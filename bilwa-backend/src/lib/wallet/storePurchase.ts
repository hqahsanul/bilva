import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import {
  StoreOrderModel,
  StoreProductModel,
  TransactionModel,
  WalletModel,
  type ShippingAddress,
  type StoreProduct,
} from "../models/index.js";
import { notifyUser } from "../email/notifyUser.js";
import { lockStoreOrderEscrow } from "./storeOrderEscrow.js";

const ESCROW_PRODUCT_TYPES = new Set(["physical", "menu_item", "service"]);

async function notifyStoreOrderPlaced(opts: {
  orderId: string;
  buyerUserId: Types.ObjectId;
  sellerUserId: Types.ObjectId;
  productTitle: string;
  amountUSD: number;
}) {
  const { orderId, buyerUserId, sellerUserId, productTitle, amountUSD } = opts;
  const price = amountUSD > 0 ? ` ($${amountUSD.toFixed(2)})` : "";
  await Promise.all([
    notifyUser({
      userId: buyerUserId,
      type: "store_order_confirmed",
      title: "Order confirmed",
      body: `Your purchase of ${productTitle}${price} is confirmed.`,
      link: "/shopper/orders",
      meta: { orderId },
    }),
    notifyUser({
      userId: sellerUserId,
      type: "store_sale",
      title: "New sale",
      body: `${productTitle}${price} — order received.`,
      link: "/me/orders",
      meta: { orderId },
    }),
  ]);
}

export function productInStock(product: StoreProduct): boolean {
  if (!product.trackInventory) return true;
  return (product.inventoryQty ?? 0) > 0;
}

async function reserveInventory(product: StoreProduct) {
  if (!product.trackInventory) return;
  const result = await StoreProductModel.updateOne(
    { _id: product._id, trackInventory: true, inventoryQty: { $gt: 0 } },
    { $inc: { inventoryQty: -1 } },
  );
  if (result.modifiedCount === 0) {
    throw ApiError.businessRule("This item is out of stock");
  }
}

async function ensureWallet(userId: Types.ObjectId) {
  return WalletModel.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { new: true, upsert: true });
}

async function creditSellerInstant(opts: {
  sellerUserId: Types.ObjectId;
  orderId: string;
  amountUSD: number;
  productTitle: string;
}) {
  const { sellerUserId, orderId, amountUSD, productTitle } = opts;
  const sellerWallet = await ensureWallet(sellerUserId);
  await WalletModel.updateOne(
    { _id: sellerWallet._id },
    { $inc: { balanceUSD: amountUSD, payoutAvailableUSD: amountUSD } },
  );
  await TransactionModel.create({
    userId: sellerUserId,
    walletId: sellerWallet._id,
    type: "store-sale",
    amountUSD,
    status: "settled",
    referenceId: `store-sale:${orderId}`,
    description: `Sale — ${productTitle}`,
  });
}

/**
 * Fulfill a store order paid by card (Stripe). No buyer wallet debit.
 */
export async function fulfillStoreProductCardPayment(opts: {
  product: StoreProduct;
  buyerUserId: Types.ObjectId;
  shippingAddress?: ShippingAddress;
  selectedColor?: string;
  selectedSize?: string;
}) {
  const { product, buyerUserId, shippingAddress, selectedColor, selectedSize } = opts;
  const amountUSD = Math.round((product.priceUSD ?? 0) * 100) / 100;

  if (product.userId.equals(buyerUserId)) {
    throw ApiError.businessRule("You cannot buy your own product");
  }
  if (product.type === "external") {
    throw ApiError.businessRule("External products are not purchased on-platform");
  }
  if (!productInStock(product)) {
    throw ApiError.businessRule("This item is out of stock");
  }

  const useEscrow = ESCROW_PRODUCT_TYPES.has(product.type);

  const order = await StoreOrderModel.create({
    productId: product._id,
    storeId: product.storeId,
    sellerUserId: product.userId,
    buyerUserId,
    productTitle: product.title,
    amountUSD,
    status: useEscrow && amountUSD > 0 ? "escrowed" : "paid",
    shippingAddress: shippingAddress ?? undefined,
    selectedColor: selectedColor || undefined,
    selectedSize: selectedSize || undefined,
    fileUrl: product.type === "digital" ? product.fileUrl : undefined,
    fileName: product.type === "digital" ? product.fileName : undefined,
  });

  await reserveInventory(product);

  if (amountUSD > 0 && !useEscrow) {
    await creditSellerInstant({
      sellerUserId: product.userId,
      orderId: order.pub_id,
      amountUSD,
      productTitle: product.title,
    });
  }

  await StoreProductModel.updateOne(
    { _id: product._id },
    { $inc: { salesCount: 1, revenueUSD: amountUSD } },
  );

  await notifyStoreOrderPlaced({
    orderId: order.pub_id,
    buyerUserId,
    sellerUserId: product.userId,
    productTitle: product.title,
    amountUSD,
  });

  return order;
}

/**
 * Purchase a store product. Digital/course: instant delivery + payout.
 * Physical/menu/service: funds held in escrow until the seller marks fulfilled.
 */
export async function purchaseStoreProduct(opts: {
  product: StoreProduct;
  buyerUserId: Types.ObjectId;
  shippingAddress?: ShippingAddress;
  selectedColor?: string;
  selectedSize?: string;
}) {
  const { product, buyerUserId, shippingAddress, selectedColor, selectedSize } = opts;
  const amountUSD = Math.round((product.priceUSD ?? 0) * 100) / 100;

  if (product.userId.equals(buyerUserId)) {
    throw ApiError.businessRule("You cannot buy your own product");
  }

  if (product.type === "external") {
    throw ApiError.businessRule("External products are not purchased on-platform");
  }
  if (!productInStock(product)) {
    throw ApiError.businessRule("This item is out of stock");
  }

  const useEscrow = ESCROW_PRODUCT_TYPES.has(product.type);

  if (amountUSD > 0) {
    const buyerWallet = await ensureWallet(buyerUserId);
    if ((buyerWallet.balanceUSD ?? 0) < amountUSD) {
      throw ApiError.businessRule(
        `Insufficient wallet balance (need $${amountUSD.toFixed(2)}). Top up your wallet to continue.`,
      );
    }
  }

  const order = await StoreOrderModel.create({
    productId: product._id,
    storeId: product.storeId,
    sellerUserId: product.userId,
    buyerUserId,
    productTitle: product.title,
    amountUSD,
    status: useEscrow && amountUSD > 0 ? "escrowed" : "paid",
    shippingAddress: shippingAddress ?? undefined,
    selectedColor: selectedColor || undefined,
    selectedSize: selectedSize || undefined,
    fileUrl: product.type === "digital" ? product.fileUrl : undefined,
    fileName: product.type === "digital" ? product.fileName : undefined,
  });

  await reserveInventory(product);

  if (amountUSD > 0) {
    if (useEscrow) {
      await lockStoreOrderEscrow({
        buyerUserId,
        orderId: order.pub_id,
        amountUSD,
        productTitle: product.title,
      });
    } else {
      const buyerWallet = await ensureWallet(buyerUserId);
      await WalletModel.updateOne({ _id: buyerWallet._id }, { $inc: { balanceUSD: -amountUSD } });
      await TransactionModel.create({
        userId: buyerUserId,
        walletId: buyerWallet._id,
        type: "store-purchase",
        amountUSD: -amountUSD,
        status: "settled",
        referenceId: `store-purchase:${order._id}`,
        description: `Purchase — ${product.title}`,
      });
      await creditSellerInstant({
        sellerUserId: product.userId,
        orderId: order.pub_id,
        amountUSD,
        productTitle: product.title,
      });
    }
  }

  await StoreProductModel.updateOne(
    { _id: product._id },
    { $inc: { salesCount: 1, revenueUSD: amountUSD } },
  );

  await notifyStoreOrderPlaced({
    orderId: order.pub_id,
    buyerUserId,
    sellerUserId: product.userId,
    productTitle: product.title,
    amountUSD,
  });

  return order;
}

export type CartLine = {
  product: StoreProduct;
  quantity: number;
  selectedColor?: string;
  selectedSize?: string;
};

function needsShipping(products: StoreProduct[]) {
  return products.some((p) => ESCROW_PRODUCT_TYPES.has(p.type));
}

export async function purchaseStoreCart(opts: {
  lines: CartLine[];
  buyerUserId: Types.ObjectId;
  shippingAddress?: ShippingAddress;
}) {
  const { lines, buyerUserId, shippingAddress } = opts;
  if (!lines.length) throw ApiError.businessRule("Cart is empty");
  if (needsShipping(lines.map((l) => l.product)) && !shippingAddress) {
    throw ApiError.businessRule("Shipping address is required for physical items");
  }
  const orders = [];
  for (const line of lines) {
    for (let i = 0; i < line.quantity; i++) {
      orders.push(
        await purchaseStoreProduct({
          product: line.product,
          buyerUserId,
          shippingAddress,
          selectedColor: line.selectedColor,
          selectedSize: line.selectedSize,
        }),
      );
    }
  }
  return orders;
}

export async function fulfillStoreCartCardPayment(opts: {
  lines: CartLine[];
  buyerUserId: Types.ObjectId;
  shippingAddress?: ShippingAddress;
}) {
  const { lines, buyerUserId, shippingAddress } = opts;
  if (!lines.length) throw ApiError.businessRule("Cart is empty");
  if (needsShipping(lines.map((l) => l.product)) && !shippingAddress) {
    throw ApiError.businessRule("Shipping address is required for physical items");
  }
  const orders = [];
  for (const line of lines) {
    for (let i = 0; i < line.quantity; i++) {
      orders.push(
        await fulfillStoreProductCardPayment({
          product: line.product,
          buyerUserId,
          shippingAddress,
          selectedColor: line.selectedColor,
          selectedSize: line.selectedSize,
        }),
      );
    }
  }
  return orders;
}

/** @deprecated Use purchaseStoreProduct */
export const purchaseDigitalProduct = purchaseStoreProduct;
