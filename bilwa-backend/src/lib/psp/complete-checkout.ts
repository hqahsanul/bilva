import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { PaymentCheckoutModel } from "../models/payment-checkout.model.js";
import { StoreOrderModel, StoreProductModel } from "../models/index.js";
import { bookEventTickets, type TicketAttendee } from "../events/book-event-ticket.js";
import { fulfillStoreProductCardPayment, fulfillStoreCartCardPayment } from "../wallet/storePurchase.js";
import { logger } from "../logger/index.js";

function parseAttendeesFromMeta(raw: unknown): TicketAttendee[] {
  if (typeof raw !== "string" || !raw.trim()) return [{ fullName: "Guest", age: 0 }];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return [{ fullName: "Guest", age: 0 }];
    const out: TicketAttendee[] = [];
    for (const row of parsed) {
      if (!row || typeof row !== "object") continue;
      const fullName = String((row as { fullName?: string }).fullName ?? "").trim();
      const age = Number((row as { age?: number }).age);
      if (!fullName || !Number.isFinite(age) || age < 0 || age > 120) continue;
      out.push({ fullName, age: Math.floor(age) });
    }
    return out.length ? out : [{ fullName: "Guest", age: 0 }];
  } catch {
    return [{ fullName: "Guest", age: 0 }];
  }
}

export async function completePaymentCheckout(checkoutId: string, userId?: Types.ObjectId) {
  const checkout = await PaymentCheckoutModel.findOne({ pub_id: checkoutId });
  if (!checkout) throw ApiError.notFound("Checkout not found");
  if (userId && !checkout.userId.equals(userId)) throw ApiError.forbidden("Checkout belongs to another user");
  if (checkout.status === "completed") {
    return { checkout, alreadyCompleted: true as const };
  }
  if (checkout.status !== "pending") {
    throw ApiError.businessRule("Checkout is no longer payable");
  }

  if (checkout.kind === "event_ticket") {
    const meta = checkout.metadata as {
      eventId?: string;
      tierId?: string;
      attendeesJson?: string;
    };
    if (!meta.eventId || !meta.tierId) throw ApiError.internal("Invalid checkout metadata");

    const attendees = parseAttendeesFromMeta(meta.attendeesJson);

    const { tickets } = await bookEventTickets({
      userId: checkout.userId,
      eventId: String(meta.eventId),
      tierId: String(meta.tierId),
      useWallet: false,
      attendees,
    });

    const ticketIds = tickets.map((t) => t.pub_id);

    checkout.status = "completed";
    checkout.completedAt = new Date();
    checkout.metadata = {
      ...checkout.metadata,
      ticketIds,
      ticketId: ticketIds[0],
    };
    await checkout.save();

    logger.info("checkout completed (event ticket)", { checkoutId, ticketIds });
    return { checkout, tickets, ticketIds, alreadyCompleted: false as const };
  }

  if (checkout.kind === "store_product") {
    const meta = checkout.metadata as {
      productId?: string;
      orderId?: string;
      shippingAddress?: unknown;
    };
    if (meta.orderId) {
      const existing = await StoreOrderModel.findOne({ pub_id: meta.orderId }).lean();
      return { checkout, order: existing, alreadyCompleted: true as const };
    }
    if (!meta.productId) throw ApiError.internal("Invalid checkout metadata");

    const product = await StoreProductModel.findOne({ pub_id: meta.productId }).lean();
    if (!product || !product.published) throw ApiError.notFound("Product not available");

    const order = await fulfillStoreProductCardPayment({
      product,
      buyerUserId: checkout.userId,
      shippingAddress: meta.shippingAddress as Parameters<typeof fulfillStoreProductCardPayment>[0]["shippingAddress"],
    });

    checkout.status = "completed";
    checkout.completedAt = new Date();
    checkout.metadata = { ...checkout.metadata, orderId: order.pub_id };
    await checkout.save();

    logger.info("checkout completed (store product)", { checkoutId, orderId: order._id });
    return { checkout, order: order.toObject(), alreadyCompleted: false as const };
  }

  if (checkout.kind === "store_cart") {
    const meta = checkout.metadata as {
      orderIds?: string[];
      cartItems?: string;
      shippingAddress?: unknown;
    };
    if (meta.orderIds?.length) {
      const orders = await StoreOrderModel.find({ _id: { $in: meta.orderIds } }).lean();
      return { checkout, orders, alreadyCompleted: true as const };
    }
    if (!meta.cartItems) throw ApiError.internal("Invalid cart checkout metadata");

    let items: { productId: string; quantity: number; selectedColor?: string; selectedSize?: string }[];
    try {
      items = JSON.parse(meta.cartItems) as {
        productId: string;
        quantity: number;
        selectedColor?: string;
        selectedSize?: string;
      }[];
    } catch {
      throw ApiError.internal("Invalid cart items metadata");
    }

    const lines = [];
    for (const item of items) {
      const product = await StoreProductModel.findOne({ pub_id: item.productId }).lean();
      if (!product || !product.published) throw ApiError.notFound("Product not available");
      lines.push({
        product,
        quantity: Math.max(1, item.quantity ?? 1),
        selectedColor: item.selectedColor,
        selectedSize: item.selectedSize,
      });
    }

    const orders = await fulfillStoreCartCardPayment({
      lines,
      buyerUserId: checkout.userId,
      shippingAddress: meta.shippingAddress as Parameters<typeof fulfillStoreCartCardPayment>[0]["shippingAddress"],
    });

    checkout.status = "completed";
    checkout.completedAt = new Date();
    checkout.metadata = { ...checkout.metadata, orderIds: orders.map((o) => o.pub_id) };
    await checkout.save();

    logger.info("checkout completed (store cart)", { checkoutId, orderIds: orders.map((o) => o._id) });
    return { checkout, orders: orders.map((o) => o.toObject()), alreadyCompleted: false as const };
  }

  throw ApiError.businessRule("Unsupported checkout kind");
}
