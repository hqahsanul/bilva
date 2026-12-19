import mongoose, { type Types } from "mongoose";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError } from "../errors/index.js";
import { env } from "../config/env.js";
import {
  BilvaCartModel,
  BilvaCategoryModel,
  BilvaCustomerModel,
  BilvaOrderHistoryModel,
  BilvaOrderItemModel,
  BilvaOrderModel,
  BilvaProductModel,
  UserModel,
  NotificationModel,
  getOrCreateBilvaSettings,
  BILVA_ORDER_CHANNELS,
} from "../models/index.js";
import { quoteProduct, roundMoney, type Rate } from "../crm/product-pricing.js";
import { checkoutIdentity, offerDiscount } from "../crm/promotions.js";
import { issueInvoice, voidInvoice } from "../crm/invoices.js";
import { ensureProductionJob } from "../crm/static-commerce.js";
import { enqueueOutbox } from "../queue/outbox.js";
import { formatInr } from "../crm/format.js";

export const skuSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .refine((s) => !/^(demo|static|sample|mock|heritage)-/i.test(s), "Reserved SKU prefix");
export const linesSchema = z
  .array(
    z.object({
      sku: skuSchema,
      qty: z.number().int().positive().max(20),
      shownUnitPrice: z.number().nonnegative().optional(),
    }),
  )
  .min(1)
  .max(30);
export const recipientSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{10,24}$/)
    .refine((s) => s.replace(/\D/g, "").length >= 10),
  email: z.string().trim().email().max(160).or(z.literal("")).default(""),
});
export const shippingSchema = z.object({
  items: linesSchema,
  shippingAddress: z.string().trim().min(5).max(700),
  shippingAddressLines: z.array(z.string().trim().max(200)).max(8).optional(),
  pin: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/),
  recipient: recipientSchema,
  sendUpdates: z.boolean().default(true),
  billingAddress: z.string().trim().min(5).max(700).optional(),
  customerNote: z.string().trim().max(300).optional(),
  couponCode: z.string().trim().max(40).optional(),
  pan: z.string().trim().max(10).optional(),
});
export const checkoutSchema = shippingSchema.extend({
  paymentMethod: z.enum(["upi", "netbanking", "card", "net-banking", "cards", "manual"]),
  termsAccepted: z.literal(true),
  expectedTotal: z.number().positive(),
  packaging: z.number().nonnegative().max(100000).optional(),
});
export const storeSchema = shippingSchema.extend({
  customerId: z.string().optional(),
  customer: recipientSchema.optional(),
  channel: z.enum(BILVA_ORDER_CHANNELS),
  deliveryNotes: z.string().max(500).optional(),
  packaging: z.number().nonnegative().max(100000).default(0),
  insurance: z.number().nonnegative().max(100000).default(0),
  paymentStatus: z.literal("Pending").optional(),
  expectedTotal: z.number().positive(),
});

export async function customerForShopper(userId: Types.ObjectId) {
  const user = await UserModel.findById(userId).lean();
  if (!user || user.role !== "shopper") throw ApiError.unauthorized();
  const existing = await BilvaCustomerModel.findOne({ shopperId: user.pub_id });
  if (existing) return existing;
  const email = user.email.endsWith("@customers.bilva.local") ? "" : user.email;
  // A matching CRM phone or email alone is not proof of ownership.
  const canStoreEmail = email && !(await BilvaCustomerModel.exists({ email }));
  const created = await BilvaCustomerModel.findOneAndUpdate(
    { shopperId: user.pub_id },
    {
      $setOnInsert: {
        shopperId: user.pub_id,
        name: user.name,
        phone: user.phone || "shopper:" + user.pub_id,
        ...(canStoreEmail ? { email } : {}),
        verified: true,
      },
    },
    { upsert: true, new: true },
  );
  if (!created) throw ApiError.conflict("Could not link your account.");
  return created;
}

export async function disabledCategories() {
  const categories = await BilvaCategoryModel.find({}).lean();
  const off = new Set(categories.filter((c) => !c.enabled).map((c) => c.pub_id));
  return categories
    .filter((c) => !c.enabled || (c.parentId && off.has(c.parentId)))
    .flatMap((c) => [c.name, c.pub_id]);
}
export async function availableFilter() {
  const off = await disabledCategories();
  return { status: "Published", category: { $nin: off }, categoryId: { $nin: off } };
}

export async function pricedLines(input: z.infer<typeof linesSchema>, rates: Rate[]) {
  const qty = new Map<string, number>();
  for (const line of input) {
    const next = (qty.get(line.sku) || 0) + line.qty;
    if (next > 20) throw ApiError.badRequest("Maximum 20 pieces per SKU");
    qty.set(line.sku, next);
  }
  const rows = await BilvaProductModel.find({
    ...(await availableFilter()),
    sku: { $in: [...qty.keys()] },
  }).lean();
  const lines = [...qty.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sku, count]) => {
      const product = rows.find((p) => p.sku === sku);
      if (!product || product.inStock === false || product.stock < count)
        throw ApiError.conflict("Unavailable quantity for " + sku);
      const quote = quoteProduct(product, rates);
      if (!quote || !(quote.price > 0)) throw ApiError.businessRule("Price unavailable for " + sku);
      const image = product.photos?.find((p) => p.isCover)?.url || product.photos?.[0]?.url;
      const certificates = product.showCertificateOnPage
        ? (product.documents ?? [])
            .filter((d) => d.url && d.status !== "Pending")
            .map((d) => ({ name: d.name, url: d.url }))
        : [];
      return {
        sku,
        qty: count,
        category: product.category,
        name: product.name,
        subtitle: product.detailLine,
        purity: product.purity || "",
        weight: product.metalWeightG ? product.metalWeightG + " g" : "",
        image,
        certificates,
        ratePerGram: quote.ratePerGram,
        metal: product.metal,
        unitPrice: quote.price,
        lineTotal: roundMoney(quote.price * count),
      };
    });
  return { lines, total: roundMoney(lines.reduce((sum, l) => sum + l.lineTotal, 0)) };
}

const Counter =
  mongoose.models.BilvaOrderCounter ||
  mongoose.model("BilvaOrderCounter", new mongoose.Schema({ _id: String, value: Number }));
async function nextOrderId() {
  const latest = await BilvaOrderModel.findOne({ orderId: /^BLW\d{6}$/ })
    .sort({ orderId: -1 })
    .select("orderId")
    .lean();
  const floor = Math.max(102435, Number(latest?.orderId.slice(3) || 0));
  const counter = await Counter.findOneAndUpdate(
    { _id: "orders" },
    [{ $set: { value: { $add: [{ $max: ["$value", floor] }, 1] } } }],
    { upsert: true, new: true },
  );
  return "BLW" + counter.value;
}

type Identity = { checkoutKey: string; digest: string; actorId: string };
export async function createPurchase(
  body: z.infer<typeof checkoutSchema> | z.infer<typeof storeSchema>,
  rates: Rate[],
  identity: Identity,
  shopper?: Types.ObjectId,
) {
  const existing = await BilvaOrderModel.findOne({ checkoutKey: identity.checkoutKey });
  if (existing) {
    if (existing.checkoutDigest !== identity.digest) throw ApiError.conflict("Order key has already been used");
    return existing;
  }
  const store = "channel" in body ? body : null;
  const { lines, total } = await pricedLines(body.items, rates);
  const packaging = roundMoney(
    ("packaging" in body && typeof body.packaging === "number" ? body.packaging : 0) || store?.packaging || 0,
  ),
    insurance = roundMoney(store?.insurance || 0);
  const applied = await offerDiscount(total, body.couponCode);
  const totalAmount = roundMoney(total + packaging + insurance - applied.discount);
  const kyc = checkoutIdentity(totalAmount, body.pan);
  if (
    totalAmount !== roundMoney(body.expectedTotal) ||
    body.items.some(
      (i) =>
        i.shownUnitPrice != null && roundMoney(i.shownUnitPrice) !== lines.find((l) => l.sku === i.sku)?.unitPrice,
    )
  ) {
    throw ApiError.conflict("Prices changed. Refresh and review the new total before submitting.");
  }
  const customer = shopper
    ? await customerForShopper(shopper)
    : store?.customerId
      ? await BilvaCustomerModel.findOne({ pub_id: store.customerId })
      : store?.customer
        ? await BilvaCustomerModel.create({
            ...store.customer,
            email: store.customer.email || undefined,
            verified: false,
          })
        : null;
  if (!customer) throw ApiError.badRequest("Select a customer");
  for (const line of lines) {
    const changed = await BilvaProductModel.updateOne(
      { sku: line.sku, status: "Published", stock: { $gte: line.qty }, inStock: { $ne: false } },
      { $inc: { stock: -line.qty } },
    );
    if (!changed.modifiedCount) throw ApiError.conflict("Stock changed for " + line.sku);
  }
  const settings = await getOrCreateBilvaSettings();
  const deliveryMode =
    env.PAYMENT_PROVIDER !== "simulation" &&
    settings.deliveryByPartner &&
    settings.deliveryPartnerName &&
    (settings.deliveryWebhookSecret || settings.deliveryStatusUrl)
      ? "partner"
      : "manual";
  const paymentMode = env.PAYMENT_PROVIDER;
  const order = await BilvaOrderModel.create({
    orderId: await nextOrderId(),
    customerId: customer._id,
    channel: store?.channel || "Website",
    paymentStatus: "Pending",
    fulfilmentStatus: "New",
    shippingAddress: body.shippingAddress,
    shippingAddressLines: body.shippingAddressLines,
    billingAddress: body.billingAddress || body.shippingAddress,
    sendUpdates: body.sendUpdates,
    pin: body.pin,
    recipient: body.recipient,
    customerNote: body.customerNote,
    deliveryNotes: store?.deliveryNotes,
    paymentMethod: "paymentMethod" in body ? body.paymentMethod : "manual",
    paymentMode,
    deliveryMode,
    totalAmount,
    packaging,
    insurance,
    couponCode: applied.code || "",
    discountAmount: applied.discount,
    kyc,
    stockReserved: true,
    reservedUntil: new Date(Date.now() + (store ? 24 * 60 : 30) * 60000),
    checkoutKey: identity.checkoutKey,
    checkoutDigest: identity.digest,
    termsAcceptedAt: shopper ? new Date() : undefined,
    metalLock: {
      pricedAt: new Date(),
      source: env.METAL_RATE_PROVIDER_URL ? "provider" : "dummy",
      lines: lines.map(({ sku, metal, purity, unitPrice, ratePerGram }) => ({
        sku,
        metal,
        purity,
        unitPrice,
        ratePerGram,
      })),
    },
  });
  await BilvaOrderItemModel.insertMany(lines.map((l) => ({ ...l, orderId: order._id })));
  if (body.customerNote?.includes("Gift presentation")) {
    await ensureProductionJob({ orderId: order.orderId, customerId: customer._id, note: body.customerNote });
  }
  await recordEvent(
    order,
    "Order placed",
    "Inventory reserved. Awaiting " + paymentMode + " payment.",
    identity.actorId,
    false,
    !!shopper,
  );
  if (shopper)
    await BilvaCartModel.updateOne(
      { customerId: customer._id },
      { $pull: { items: { sku: { $in: lines.map((l) => l.sku) } } } },
    );
  await enqueueOutbox({
    eventId: "order:" + order.orderId,
    kind: "order",
    aggregateId: order.orderId,
    payload: {
      orderId: order.orderId,
      totalAmount,
      paymentStatus: order.paymentStatus,
      fulfilmentStatus: order.fulfilmentStatus,
    },
  });
  return order;
}
type Order = InstanceType<typeof BilvaOrderModel>;
export async function recordEvent(
  order: Order,
  title: string,
  detail: string,
  actor?: string,
  notify = false,
  byShopper = false,
) {
  await BilvaOrderHistoryModel.create({
    orderId: order._id,
    title,
    detail,
    at: new Date(),
    kind: byShopper ? "customer" : "staff",
    createdBy: actor,
  });
  if (!notify || !order.sendUpdates) return;
  const customer = await BilvaCustomerModel.findById(order.customerId).lean();
  const user = customer?.shopperId ? await UserModel.findOne({ pub_id: customer.shopperId }).lean() : null;
  if (user)
    await NotificationModel.create({
      userId: user._id,
      type: "order",
      title,
      body: detail,
      link: "/my-account#recent-orders",
      meta: { orderId: order.orderId },
    });
}
export async function receipt(order: Order) {
  const items = await BilvaOrderItemModel.find({ orderId: order._id }).lean();
  const notifications = await NotificationModel.find({ "meta.orderId": order.orderId, type: "order" })
    .select("title body createdAt -_id")
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();
  return {
    notifications,
    orderId: order.orderId,
    paymentStatus: order.paymentStatus,
    paymentMode: order.paymentMode,
    paymentMethod: order.paymentMethod,
    fulfilmentStatus: order.fulfilmentStatus,
    createdAt: order.createdAt,
    totalAmount: order.totalAmount,
    totalLabel: formatInr(order.totalAmount),
    billingAddress: order.billingAddress,
    recipient: order.recipient,
    shippingAddress: order.shippingAddress,
    pin: order.pin,
    deliveryMode: order.deliveryMode || "manual",
    trackingNumber: order.trackingNumber,
    courierName: order.courierName,
    transactionRef: order.paymentTransactionRef,
    reservedUntil: order.reservedUntil,
    returnRequestedAt: order.returnRequestedAt,
    packaging: order.packaging,
    insurance: order.insurance,
    items: items.map(({ sku, name, subtitle, qty, unitPrice, lineTotal, image, certificates }) => ({
      sku,
      name,
      subtitle,
      qty,
      unitPrice,
      lineTotal,
      image,
      certificates: order.paymentStatus === "Paid" ? certificates : [],
    })),
  };
}
export const actionSchema = z.object({
  action: z.enum(["simulate-success", "simulate-failure", "confirm", "cancel", "request-return", "refund"]),
  reference: z.string().trim().min(3).max(100).optional(),
});
export async function changeOrder(
  order: Order,
  body: z.infer<typeof actionSchema>,
  staff: boolean,
  actor: string,
) {
  const a = body.action;
  const paid = order.paymentStatus === "Paid";
  const closed = ["Cancelled", "Returned"].includes(order.fulfilmentStatus);
  const shipped = ["Shipped", "Delivered"].includes(order.fulfilmentStatus);
  if (a === "cancel" || a === "refund") {
    if (closed) return;
    if (a === "refund" && (!staff || !paid)) throw ApiError.forbidden();
    if (
      (shipped && (!staff || order.fulfilmentStatus !== "Delivered" || !order.returnRequestedAt)) ||
      (paid && !staff && order.paymentMode !== "simulation")
    )
      throw ApiError.businessRule("Staff must confirm the return or refund.");
    if (paid) {
      if (order.paymentMode !== "simulation" && !body.reference)
        throw ApiError.badRequest("Provide the completed refund reference");
      order.refundReference = order.paymentMode === "simulation" ? "TEST-REFUND-" + randomUUID() : body.reference;
      order.paymentStatus = "Refunded";
      await voidInvoice(order.orderId);
    }
    if (order.stockReserved) {
      const items = await BilvaOrderItemModel.find({ orderId: order._id }).lean();
      for (const line of items) {
        const r = await BilvaProductModel.updateOne({ sku: line.sku }, { $inc: { stock: line.qty } });
        if (!r.matchedCount) throw ApiError.conflict("Cannot restore stock for " + line.sku);
      }
      order.stockReserved = false;
    }
    order.fulfilmentStatus = shipped ? "Returned" : "Cancelled";
    order.reservedUntil = undefined;
  } else if (a === "request-return") {
    if (!paid || order.fulfilmentStatus !== "Delivered")
      throw ApiError.conflict("Only delivered orders can be returned");
    if (order.returnRequestedAt) return;
    order.returnRequestedAt = new Date();
  } else {
    if (closed || (order.reservedUntil && order.reservedUntil <= new Date()))
      throw ApiError.conflict("This reservation has ended");
    if (a === "confirm" && (!staff || !body.reference || order.paymentMode !== "manual"))
      throw ApiError.forbidden("Manual confirmation requires staff and a payment reference");
    if (a !== "confirm" && (order.paymentMode !== "simulation" || env.PAYMENT_PROVIDER !== "simulation"))
      throw ApiError.forbidden("Simulation disabled");
    if (paid) {
      if (a === "simulate-failure" || (a === "confirm" && body.reference !== order.paymentTransactionRef))
        throw ApiError.conflict("Already paid");
      return;
    }
    if (a === "simulate-failure") {
      if (order.paymentStatus === "Failed") return;
      order.paymentStatus = "Failed";
    } else {
      order.paymentStatus = "Paid";
      await issueInvoice(order);
      order.paymentTransactionRef = a === "confirm" ? body.reference : "TEST-" + randomUUID();
      order.reservedUntil = undefined;
      order.fulfilmentStatus = "Packing";
    }
  }
  await order.save();
  await recordEvent(
    order,
    a,
    order.orderId + " · " + order.paymentMode + " · " + order.paymentStatus + " · " + order.fulfilmentStatus,
    actor,
    true,
    !staff,
  );
}
export async function expireReservations() {
  const pending = await BilvaOrderModel.find({
    reservedUntil: { $lte: new Date() },
    stockReserved: true,
    paymentStatus: { $in: ["Pending", "Failed"] },
  })
    .limit(100)
    .select("_id")
    .lean();
  for (const { _id } of pending)
    await mongoose.connection.transaction(async () => {
      const order = await BilvaOrderModel.findById(_id);
      if (order?.reservedUntil && order.reservedUntil <= new Date() && order.paymentStatus !== "Paid")
        await changeOrder(order, { action: "cancel" }, true, "expiry");
    });
}
