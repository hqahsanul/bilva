import { Router } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { requestIdentity } from "../lib/commerce/idempotent.js";
import {
  customerForShopper,
  availableFilter,
  actionSchema,
  changeOrder,
  createPurchase,
  linesSchema,
  checkoutSchema,
  pricedLines,
  receipt,
  skuSchema,
} from "../lib/commerce/orders.js";
import { loadStoredRates } from "../lib/crm/sync-metal-rates.js";
import { quoteProduct } from "../lib/crm/product-pricing.js";
import { env } from "../lib/config/env.js";
import {
  ApiError,
  asyncHandler,
  rateLimit,
  requireAuth,
  requireRole,
  validate,
  BilvaAddressModel,
  BilvaCartModel,
  BilvaCustomerModel,
  BilvaOrderItemModel,
  BilvaOrderModel,
  BilvaProductModel,
  BilvaWishlistModel,
  BilvaSupportModel,
  BILVA_SUPPORT_TYPES,
  UserModel,
  logger,
} from "../lib/index.js";
import { enqueueOutbox } from "../lib/queue/outbox.js";
import { runIdempotent } from "../lib/commerce/idempotent.js";
import { productHref } from "../lib/crm/product-href.js";
import { ratesForOrderPricing } from "../lib/crm/sync-metal-rates.js";
import { offerDiscount } from "../lib/crm/promotions.js";
import { invoicesForCustomer } from "../lib/crm/invoices.js";

export const accountCommerceRouter = Router();

const shopperLimit = rateLimit({
  bucket: "account-commerce",
  windowSeconds: 60,
  max: 90,
  keyResolver: (req) => req.user?.sub ?? req.ip ?? "anon",
});

accountCommerceRouter.use(requireAuth, requireRole("shopper"), shopperLimit);
accountCommerceRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

const lineSchema = z.object({
  sku: skuSchema,
  qty: z.number().int().min(1).max(20),
  /** Price the shopper saw when the piece was added. Used only to detect a rate move. */
  shownUnitPrice: z.number().min(0).optional(),
});

function formatInr(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/** Collapse repeated SKUs so a bag or wishlist cannot store the same piece twice. */
function mergeLines(lines: Array<{ sku: string; qty: number }>) {
  const bySku = new Map<string, number>();
  for (const line of lines) {
    const sku = line.sku.trim();
    const count = (bySku.get(sku) ?? 0) + line.qty;
    if (count > 20) throw ApiError.badRequest("Maximum 20 pieces per SKU");
    bySku.set(sku, count);
  }
  return [...bySku.entries()].map(([sku, qty]) => ({ sku, qty }));
}

async function publishedBySku(skus: string[]) {
  const found = await BilvaProductModel.find({
    sku: { $in: skus },
    ...(await availableFilter()),
  }).lean();
  const rates = await loadStoredRates();
  const products = new Map(
    found.map((product) => [product.sku, { ...product, price: quoteProduct(product, rates)?.price ?? 0 }]),
  );
  const missing = skus.filter((sku) => !products.has(sku));
  if (missing.length) {
    throw ApiError.badRequest("One or more pieces are not available", { skus: missing });
  }
  return products;
}

function cardFromProduct(
  product: {
    sku: string;
    name: string;
    detailLine?: string | null;
    metalLine?: string | null;
    price: number;
    purity?: string | null;
    metalWeightG?: number | null;
    photos?: Array<{ url: string; isCover?: boolean | null; sortOrder?: number | null }>;
    productType?: string | null;
    collectionName?: string | null;
    metal?: string | null;
    category?: string | null;
    tags?: string[] | null;
    thumb?: string | null;
  },
  qty: number,
) {
  const photos = [...(product.photos ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const cover = photos.find((photo) => photo.isCover) ?? photos[0];
  const subtitle =
    [product.metalLine, product.purity, product.metalWeightG != null ? `${product.metalWeightG} g` : null]
      .filter(Boolean)
      .join(" · ") ||
    product.detailLine ||
    "";
  const href = productHref({
    sku: product.sku,
    productType: product.productType,
    collectionName: product.collectionName,
    category: product.category,
    metal: product.metal,
    thumb: product.thumb,
    tags: product.tags,
  });
  return {
    sku: product.sku,
    qty,
    title: product.name,
    subtitle,
    unitPrice: product.price,
    lineTotal: product.price * qty,
    price: formatInr(product.price),
    lineTotalLabel: formatInr(product.price * qty),
    imageSrc: cover?.url || "/icon-192.png",
    imageAlt: product.name,
    href,
    purity: product.purity || "",
    weight: product.metalWeightG != null ? `${product.metalWeightG} g` : "",
  };
}

accountCommerceRouter.get(
  "/bag",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const cart = await BilvaCartModel.findOne({ customerId: customer._id }).lean();
    const lines = cart?.items ?? [];
    if (!lines.length) {
      res.json({ items: [] });
      return;
    }
    const found = await BilvaProductModel.find({
      sku: { $in: lines.map((line) => line.sku) },
      ...(await availableFilter()),
    }).lean();
    const rates = await loadStoredRates();
    const products = new Map(
      found.map((product) => [product.sku, { ...product, price: quoteProduct(product, rates)?.price ?? 0 }]),
    );
    const items = lines
      .filter((line) => products.has(line.sku))
      .map((line) => cardFromProduct(products.get(line.sku)!, line.qty));
    res.json({ items });
  }),
);

accountCommerceRouter.put(
  "/bag",
  validate({ body: z.object({ items: z.array(lineSchema).max(30) }) }),
  asyncHandler(async (req, res) => {
    const body = req.body as { items: Array<{ sku: string; qty: number }> };
    await runIdempotent(req, res, "account-bag", async () => {
      const customer = await customerForShopper(req.authUserId!);
      const merged = mergeLines(body.items);
      const products = merged.length ? await publishedBySku(merged.map((line) => line.sku)) : new Map();
      for (const line of merged) {
        const product = products.get(line.sku);
        if (product?.inStock === false || product?.stock < line.qty)
          throw ApiError.conflict("Unavailable quantity for " + line.sku);
      }
      await BilvaCartModel.findOneAndUpdate(
        { customerId: customer._id },
        { $set: { items: merged } },
        { upsert: true, new: true },
      );
      return {
        status: 200,
        body: {
          items: merged.map((line) => cardFromProduct(products.get(line.sku)!, line.qty)),
        },
      };
    });
  }),
);

accountCommerceRouter.get(
  "/wishlist",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const saved = await BilvaWishlistModel.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean();
    if (!saved.length) {
      res.json({ items: [] });
      return;
    }
    const products = await BilvaProductModel.find({
      sku: { $in: saved.map((row) => row.sku) },
      ...(await availableFilter()),
    }).lean();
    const rates = await loadStoredRates();
    const bySku = new Map(
      products.map((product) => [product.sku, { ...product, price: quoteProduct(product, rates)?.price ?? 0 }]),
    );
    res.json({
      items: saved.filter((row) => bySku.has(row.sku)).map((row) => cardFromProduct(bySku.get(row.sku)!, 1)),
    });
  }),
);

accountCommerceRouter.put(
  "/wishlist",
  validate({ body: z.object({ skus: z.array(z.string().trim().min(1).max(40)).max(50) }) }),
  asyncHandler(async (req, res) => {
    const skus = [...new Set((req.body as { skus: string[] }).skus.map((sku) => sku.trim()))];
    await runIdempotent(req, res, "account-wishlist", async () => {
      const customer = await customerForShopper(req.authUserId!);
      if (skus.length) await publishedBySku(skus);
      await BilvaCustomerModel.updateOne({ _id: customer._id }, { $inc: { __v: 1 } });
      const existing = await BilvaWishlistModel.find({ customerId: customer._id }).lean();
      const keep = new Set(skus);
      const remove = existing.filter((row) => !keep.has(row.sku)).map((row) => row._id);
      if (remove.length) await BilvaWishlistModel.deleteMany({ _id: { $in: remove } });
      if (skus.length) {
        await BilvaWishlistModel.bulkWrite(
          skus.map((sku) => ({
            updateOne: {
              filter: { customerId: customer._id, sku },
              update: { $setOnInsert: { customerId: customer._id, sku } },
              upsert: true,
            },
          })),
        );
      }
      const products = skus.length ? await publishedBySku(skus) : new Map();
      return {
        status: 200,
        body: { items: skus.map((sku) => cardFromProduct(products.get(sku)!, 1)) },
      };
    });
  }),
);

const addressSchema = z.object({
  id: z.string().trim().min(1).max(40).optional(),
  label: z.string().trim().min(1).max(40),
  fullName: z.string().trim().min(2).max(120),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pin: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
  phone: z.string().trim().max(24).optional(),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  isDefault: z.boolean().optional(),
});

function serializeAddress(row: {
  pub_id: string;
  label: string;
  fullName: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pin: string;
  phone?: string | null;
  email?: string | null;
  isDefault?: boolean | null;
}) {
  const lines = [row.fullName, row.addressLine1, row.addressLine2, `${row.city}, ${row.state}`]
    .map((line) => (line || "").trim())
    .filter(Boolean);
  return {
    id: row.pub_id,
    label: row.label,
    fullName: row.fullName,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2 || "",
    landmark: row.landmark || "",
    city: row.city,
    state: row.state,
    pin: row.pin,
    phone: row.phone || "",
    email: row.email || "",
    isDefault: Boolean(row.isDefault),
    lines,
  };
}

accountCommerceRouter.get(
  "/addresses",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const rows = await BilvaAddressModel.find({ customerId: customer._id })
      .sort({ isDefault: -1, updatedAt: -1 })
      .lean();
    res.json({ items: rows.map(serializeAddress) });
  }),
);

accountCommerceRouter.put(
  "/addresses",
  validate({ body: z.object({ items: z.array(addressSchema).max(12) }) }),
  asyncHandler(async (req, res) => {
    const body = req.body as { items: Array<z.infer<typeof addressSchema>> };
    await runIdempotent(req, res, "account-addresses", async () => {
      const customer = await customerForShopper(req.authUserId!);
      await BilvaCustomerModel.updateOne({ _id: customer._id }, { $inc: { addressVersion: 1 } });
      const saved = [];
      for (const item of body.items) {
        const payload = {
          label: item.label,
          fullName: item.fullName,
          addressLine1: item.addressLine1,
          addressLine2: item.addressLine2 || "",
          landmark: item.landmark || "",
          city: item.city,
          state: item.state,
          pin: item.pin,
          phone: item.phone || "",
          email: item.email || "",
          ...(item.isDefault ? { isDefault: true } : {}),
        };
        if (item.id) {
          const updated = await BilvaAddressModel.findOneAndUpdate(
            { customerId: customer._id, pub_id: item.id },
            { $set: payload },
            { new: true },
          ).lean();
          if (!updated) throw ApiError.conflict("Address changed. Reload your addresses.");
          if (updated) {
            saved.push(updated);
            continue;
          }
        }
        const created = await BilvaAddressModel.create({
          customerId: customer._id,
          ...payload,
        });
        saved.push(created.toObject());
      }

      const count = await BilvaAddressModel.countDocuments({ customerId: customer._id });
      if (count > 12) throw ApiError.badRequest("Maximum 12 saved addresses.");
      const requested = body.items.findIndex((i) => i.isDefault);
      const preferred =
        requested >= 0
          ? saved[requested]
          : ((await BilvaAddressModel.findOne({ customerId: customer._id, isDefault: true })) ?? saved[0]);
      if (preferred) {
        const defaultId = preferred._id;
        await BilvaAddressModel.updateOne({ _id: defaultId }, { $set: { isDefault: true } });
        await BilvaAddressModel.updateMany(
          { customerId: customer._id, _id: { $ne: defaultId } },
          { $set: { isDefault: false } },
        );
      }

      const rows = await BilvaAddressModel.find({ customerId: customer._id })
        .sort({ isDefault: -1, updatedAt: -1 })
        .lean();
      return { status: 200, body: { items: rows.map(serializeAddress) } };
    });
  }),
);

accountCommerceRouter.delete(
  "/addresses/:addressId",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const deleted = await mongoose.connection.transaction(async () => {
      await BilvaCustomerModel.updateOne({ _id: customer._id }, { $inc: { addressVersion: 1 } });
      const removed = await BilvaAddressModel.findOneAndDelete({
        customerId: customer._id,
        pub_id: req.params.addressId,
      }).lean();
      if (!removed) throw ApiError.notFound("Address not found.");
      if (removed.isDefault)
        await BilvaAddressModel.findOneAndUpdate(
          { customerId: customer._id },
          { $set: { isDefault: true } },
          { sort: { updatedAt: -1 } },
        );
      return removed;
    });
    res.json({ ok: true, id: deleted.pub_id });
  }),
);

accountCommerceRouter.post(
  "/quote",
  validate({
    body: z.object({
      items: linesSchema,
      couponCode: z.string().trim().max(40).optional(),
      packaging: z.number().nonnegative().max(100000).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const result = await pricedLines(req.body.items, await ratesForOrderPricing());
    const applied = await offerDiscount(result.total, req.body.couponCode);
    const packaging = Math.round((req.body.packaging || 0) * 100) / 100;
    res.json({
      ...result,
      merchandise: result.total,
      discount: applied.discount,
      coupon: applied.code,
      packaging,
      total: Math.round((result.total - applied.discount + packaging) * 100) / 100,
      paymentMode: env.PAYMENT_PROVIDER,
      rateSource: env.METAL_RATE_PROVIDER_URL ? "provider" : "dummy",
    });
  }),
);

function supportJson(ticket: {
  pub_id: string;
  orderId?: string | null;
  issueType: string;
  message: string;
  status: string;
  createdAt?: Date;
}) {
  return {
    id: ticket.pub_id,
    orderId: ticket.orderId || "",
    issueType: ticket.issueType,
    message: ticket.message,
    status: ticket.status,
    createdAt: ticket.createdAt ?? null,
  };
}

accountCommerceRouter.get(
  "/support",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const items = await BilvaSupportModel.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean();
    res.json({ items: items.map(supportJson) });
  }),
);

accountCommerceRouter.post(
  "/support",
  validate({
    body: z.object({
      issueType: z.enum(BILVA_SUPPORT_TYPES),
      message: z.string().trim().min(5).max(2000),
      orderId: z.string().trim().max(40).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const body = req.body as { issueType: (typeof BILVA_SUPPORT_TYPES)[number]; message: string; orderId?: string };
    if (body.orderId) {
      const owned = await BilvaOrderModel.exists({ orderId: body.orderId, customerId: customer._id });
      if (!owned) throw ApiError.badRequest("That order is not on your account.");
    }
    const ticket = await BilvaSupportModel.create({
      customerId: customer._id,
      orderId: body.orderId || "",
      name: customer.name,
      email: customer.email || "",
      phone: customer.phone,
      issueType: body.issueType,
      message: body.message,
    });
    res.status(201).json(supportJson(ticket));
  }),
);

accountCommerceRouter.get(
  "/invoices",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const items = await invoicesForCustomer(customer._id);
    res.json({
      items: items.map((invoice) => ({
        id: invoice.pub_id,
        invoiceNumber: invoice.invoiceNumber,
        orderId: invoice.orderId,
        total: formatInr(invoice.total),
        gst: formatInr(invoice.gstAmount),
        status: invoice.status,
        issuedAt: invoice.issuedAt,
      })),
    });
  }),
);

accountCommerceRouter.post(
  "/orders",
  validate({ body: checkoutSchema }),
  asyncHandler(async (req, res) => {
    const scope = "account-order";
    const identity = requestIdentity(req, scope);
    const rates = await ratesForOrderPricing();
    await runIdempotent(req, res, scope, async () => {
      const order = await createPurchase(req.body, rates, identity, req.authUserId);
      return { status: 201, body: await receipt(order) };
    });
  }),
);
accountCommerceRouter.get(
  "/orders/:id",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const order = await BilvaOrderModel.findOne({ orderId: req.params.id, customerId: customer._id });
    if (!order) throw ApiError.notFound("Order not found");
    res.json(await receipt(order));
  }),
);
accountCommerceRouter.post(
  "/orders/:id/actions",
  validate({ body: actionSchema }),
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const result = await mongoose.connection.transaction(async () => {
      const order = await BilvaOrderModel.findOne({ orderId: req.params.id, customerId: customer._id });
      if (!order) throw ApiError.notFound("Order not found");
      await changeOrder(order, req.body, false, req.user!.sub);
      return receipt(order);
    });
    res.json(result);
  }),
);
