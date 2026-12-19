import { ensureLandingStorefrontProducts } from "../lib/crm/content-bootstrap.js";
import mongoose from "mongoose";
import {
  actionSchema,
  changeOrder,
  createPurchase,
  storeSchema,
  skuSchema,
  linesSchema,
  pricedLines,
} from "../lib/commerce/orders.js";
import { runIdempotent, requestIdentity } from "../lib/commerce/idempotent.js";
import { ratesForOrderPricing, loadStoredRates } from "../lib/crm/sync-metal-rates.js";
import { activeDiscount, quoteProduct, roundMoney } from "../lib/crm/product-pricing.js";
import { moveOrder } from "../lib/crm/delivery-partner.js";
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { notifyLandingRevalidate } from "../lib/crm/notify-landing-revalidate.js";
import { enqueueOutbox } from "../lib/queue/outbox.js";
import {
  ApiError,
  asyncHandler,
  requireAuth,
  requireRole,
  validate,
  BilvaCustomerModel,
  BilvaProductModel,
  BilvaOrderModel,
  BilvaOrderItemModel,
  BilvaOrderHistoryModel,
  BilvaCategoryModel,
  BilvaMetalRateModel,
  BilvaCertificateModel,
  BilvaEnquiryModel,
  BilvaOfferModel,
  BilvaInvoiceModel,
  BilvaSupportModel,
  BILVA_OFFER_TYPES,
  BILVA_SUPPORT_STATUSES,
  FileModel,
  BilvaSettingsModel,
  getOrCreateBilvaSettings,
  DEFAULT_BILVA_SETTINGS,
  serializeBilvaSettings,
  BILVA_ORDER_CHANNELS,
  BILVA_PAYMENT_STATUSES,
  BILVA_FULFILMENT_STATUSES,
  BILVA_PRODUCT_THUMBS,
  BILVA_PRICE_TYPES,
  BILVA_DOCUMENTATION,
  BILVA_PRODUCT_STATUS,
  BILVA_SALE_MODES,
  BILVA_PRODUCT_DOC_STATUSES,
  BILVA_CERTIFICATE_STATUSES,
  BILVA_ENQUIRY_STATUSES,
  BILVA_METALS,
} from "../lib/index.js";
import {
  addDays,
  csvEscape,
  formatInr,
  formatInrAmount,
  formatInrCompact,
  formatIstChartDay,
  formatIstDate,
  formatIstDateTime,
  fulfilmentTone,
  paymentTone,
  slugify,
  splitProductName,
  startOfIstDay,
} from "../lib/crm/format.js";
import { computeProductPricing, type ProductPricingBreakdown } from "../lib/crm/product-pricing.js";
import type { BilvaProduct } from "../lib/models/bilva-product.model.js";
import { applyDeliveryUpdate, pollOrderDelivery } from "../lib/crm/delivery-partner.js";

export const crmRouter = Router();

crmRouter.use(requireAuth, requireRole("staff", "admin"));

const lowStockFilter = { $expr: { $lte: ["$stock", { $ifNull: ["$lowStockAt", 10] }] } };
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PENDING_FULFILMENT = ["New", "Packing", "Ready to pack", "Ready to ship", "Packed"] as const;
const NEEDS_ACTION_FULFILMENT = ["New", "Packing", "Ready to pack", "Ready to ship"] as const;

type LeanOrder = {
  recipient?: { name?: string; phone?: string; email?: string };
  paymentMode?: string;
  deliveryMode?: string;
  returnRequestedAt?: Date;
  _id: unknown;
  orderId: string;
  customerId: unknown;
  channel: string;
  paymentStatus: string;
  fulfilmentStatus: string;
  totalAmount: number;
  packaging: number;
  insurance: number;
  couponCode?: string;
  discountAmount?: number;
  shippingAddress: string;
  shippingAddressLines?: string[];
  pin?: string;
  deliveryNotes?: string;
  paymentTransactionRef?: string;
  metalLock?: Record<string, unknown> | null;
  kyc?: Record<string, unknown> | null;
  staffNote?: Record<string, unknown> | null;
  courierName?: string;
  trackingNumber?: string;
  deliveryStatusUpdatedAt?: Date | null;
  dispatchDate?: string;
  shippingService?: string;
  customerNote?: string;
  createdAt: Date;
  updatedAt: Date;
};

type LeanCustomer = {
  _id: unknown;
  pub_id: string;
  name: string;
  phone: string;
  email?: string;
  verified?: boolean;
};

type LeanItem = {
  sku: string;
  name: string;
  subtitle?: string;
  purity?: string;
  weight?: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
};

type LeanProduct = BilvaProduct;

function productNeedsAttention(p: { documentation: string; hsn: string; box: string }): boolean {
  return p.documentation !== "Ready" || p.hsn === "Missing" || !p.hsn || p.box === "—" || !p.box;
}

function thumbFromWizard(metal: string, productType: string): (typeof BILVA_PRODUCT_THUMBS)[number] {
  const t = productType.toLowerCase();
  if (metal === "Gold") return /bar/.test(t) ? "gbar" : "gcoin";
  if (metal === "Silver") return /bar/.test(t) ? "sbar" : "scoin";
  return "gift";
}

async function resolveCategory(name: string) {
  const category = await BilvaCategoryModel.findOne({ name }).lean();
  if (!category) {
    throw ApiError.badRequest("Select a current category");
  }
  if (
    !category.enabled ||
    (category.parentId && !(await BilvaCategoryModel.exists({ pub_id: category.parentId, enabled: true })))
  )
    throw ApiError.badRequest("Category is disabled");
  return category.pub_id;
}
type ProductDoc = InstanceType<typeof BilvaProductModel>;
async function findProductByIdOrSku(id: string) {
  const product = await BilvaProductModel.findOne({ $or: [{ pub_id: id }, { sku: id }] });
  if (product?.status === "Published" && product.pendingRevision) {
    product.set(product.pendingRevision.fields);
  }
  return product;
}
async function saveRevision(product: ProductDoc) {
  if (product.status !== "Published") return product.save();
  await product.validate();
  const current = await BilvaProductModel.findOne({ _id: product._id, updatedAt: product.updatedAt }).lean();
  if (!current) throw ApiError.conflict("Product changed. Reload the editor.");
  const fields: Record<string, unknown> = { ...current.pendingRevision?.fields };
  for (const path of product.directModifiedPaths()) {
    if (!["pendingRevision", "_id", "pub_id", "status", "sku"].includes(path)) fields[path] = product.get(path);
  }
  if (product.isModified("stock") && product.stock === current.stock) delete fields.stock;
  const baseStock =
    fields.stock === undefined ? current.stock : (current.pendingRevision?.baseStock ?? current.stock);
  const updated = await BilvaProductModel.updateOne(
    { _id: product._id, updatedAt: product.updatedAt },
    { $set: { pendingRevision: { fields, baseStock } } },
  );
  if (!updated.matchedCount) throw ApiError.conflict("Product changed. Reload the editor.");
}
function documentationFromDocuments(
  documents: Array<{ status: string }> | undefined,
): (typeof BILVA_DOCUMENTATION)[number] {
  const docs = documents ?? [];
  if (docs.some((d) => d.status === "Verified" || d.status === "Ready")) return "Ready";
  return "Needs certificate";
}

function pricingFromProduct(p: LeanProduct): ProductPricingBreakdown | null {
  if (p.metalWeightG == null || p.metalRatePerGram == null) return null;
  return computeProductPricing({
    metalWeightG: p.metalWeightG,
    metalRatePerGram: p.metalRatePerGram,
    convenienceFee: p.convenienceFee ?? 0,
    packagingFee: p.packagingFee ?? 0,
    insuranceCost: p.insuranceCost ?? 0,
    insuranceCoveredByBilva: p.insuranceCoveredByBilva ?? true,
    shippingFee: p.shippingFee ?? 0,
    discountPercent: activeDiscount(p),
    gstPercent: p.gstPercent ?? 3,
  });
}

function resolvedCategory(p: LeanProduct): string {
  return p.category || p.productType?.trim() || p.collectionName?.trim() || "";
}

function resolvedDetailLine(p: LeanProduct): string {
  if (p.shortDescription?.trim()) return p.shortDescription.trim();
  if (p.metal && p.purity) return `${p.metal} · ${p.purity}`;
  return p.detailLine;
}

function resolvedMetalLine(p: LeanProduct): string {
  if (p.metalWeightG != null) return `Metal wt: ${p.metalWeightG}g`;
  return p.metalLine;
}

function resolvedPriceType(p: LeanProduct, pricing: ProductPricingBreakdown | null): string {
  if (pricing && (p.metal === "Gold" || p.metal === "Silver")) return "Live-rate";
  return p.priceType;
}

function productReadiness(p: LeanProduct) {
  const basics = !!(p.metal && p.name?.trim() && p.sku?.trim() && p.productType?.trim());
  const details = !!(p.metalWeightG != null && p.metalWeightG > 0 && p.purity?.trim());
  const pricing = !!(p.metalRatePerGram && p.metalRatePerGram > 0 && p.metalWeightG && p.packWeight > 0);
  const photos = Array.isArray(p.photos) && p.photos.length > 0;
  const certificatesWarning =
    (p.metal === "Gold" || p.metal === "Silver") &&
    !(p.documents ?? []).some((d) => d.status === "Verified" || d.status === "Ready");
  return { basics, details, pricing, photos, certificatesWarning };
}

function formatBoxFromDims(lengthCm?: number | null, widthCm?: number | null, heightCm?: number | null) {
  if (lengthCm == null || widthCm == null || heightCm == null) return undefined;
  return `${lengthCm} × ${widthCm} × ${heightCm} cm`;
}

function serializeProduct(p: LeanProduct) {
  const pricing = pricingFromProduct(p);
  const category = resolvedCategory(p);
  const detailLine = resolvedDetailLine(p);
  const metalLine = resolvedMetalLine(p);
  const priceType = resolvedPriceType(p, pricing);
  const price = pricing ? pricing.sellingPrice : p.price;

  return {
    id: p.pub_id,
    name: p.name,
    sku: p.sku,
    category,
    detailLine,
    metalLine,
    thumb: p.thumb,
    coverUrl: (p.photos ?? []).find((photo) => photo.isCover)?.url ?? p.photos?.[0]?.url ?? null,
    stock: p.stock,
    price,
    priceType,
    packWeight: p.packWeight,
    box: p.box,
    hsn: p.hsn,
    documentation: p.documentation,
    status: p.status,
    purity: p.purity ?? null,
    metalWeightG: p.metalWeightG ?? null,

    metal: p.metal ?? null,
    productType: p.productType ?? null,
    collection: p.collectionName ?? null,
    shortDescription: p.shortDescription ?? null,
    tags: p.tags ?? [],
    featuredOnStorefront: p.featuredOnStorefront ?? false,
    finish: p.finish ?? null,
    design: p.design ?? null,
    shape: p.shape ?? null,
    hallmarkRef: p.hallmarkRef ?? null,
    lowStockAt: p.lowStockAt ?? 10,
    inStock: p.inStock ?? true,
    packLengthCm: p.packLengthCm ?? null,
    packWidthCm: p.packWidthCm ?? null,
    packHeightCm: p.packHeightCm ?? null,
    convenienceFee: p.convenienceFee ?? 0,
    packagingFee: p.packagingFee ?? 0,
    insuranceCost: p.insuranceCost ?? 0,
    shippingFee: p.shippingFee ?? 0,
    insuranceCoveredByBilva: p.insuranceCoveredByBilva ?? true,
    saleEnabled: p.saleEnabled ?? false,
    discountPercent: p.discountPercent ?? 0,
    saleStarts: p.saleStarts ? new Date(p.saleStarts).toISOString() : null,
    saleEnds: p.saleEnds ? new Date(p.saleEnds).toISOString() : null,
    saleMode: p.saleMode ?? "schedule",
    metalRatePerGram: p.metalRatePerGram ?? null,
    gstPercent: p.gstPercent ?? 3,
    photos: (p.photos ?? []).map((ph) => ({
      url: ph.url,
      caption: ph.caption ?? null,
      isCover: ph.isCover ?? false,
      sortOrder: ph.sortOrder ?? 0,
    })),
    documents: (p.documents ?? []).map((doc) => ({
      name: doc.name,
      url: doc.url ?? null,
      status: doc.status,
    })),
    showCertificateOnPage: p.showCertificateOnPage ?? true,
    publishTo: p.publishTo ?? null,
    visibleInSearch: p.visibleInSearch ?? true,
    wizardStep: p.wizardStep ?? 1,
    ...(pricing ? { pricing } : {}),
  };
}

function filterCategoryFromProduct(category: string, name: string, detailLine: string): string {
  if (/gold coin/i.test(name) || /gcoin/i.test(detailLine)) return "Gold Coin";
  if (/silver bar/i.test(name) || /silver/i.test(detailLine)) return "Silver Bar";
  if (/rudraksha/i.test(name) || /rudraksha/i.test(detailLine)) return "Rudraksha";
  if (/gem|ruby|sapphire|emerald/i.test(name) || /gem/i.test(category)) return "Gemstone";
  if (/gift/i.test(name) || /gift/i.test(category)) return "Gifting Box";
  return category || "Other";
}

async function buildOrderRow(order: LeanOrder, customer: LeanCustomer | null, item: LeanItem | null) {
  const weightLabel = item?.subtitle || item?.weight || "";
  const categoryParen = weightLabel ? (weightLabel.startsWith("(") ? weightLabel : `(${weightLabel})`) : "";
  return {
    id: order.orderId,
    date: formatIstDate(order.createdAt),
    customer: customer?.name ?? "Unknown",
    phone: customer?.phone ?? "",
    item: item?.name?.split("–")[0]?.split("-")[0]?.trim().split(/\s+/).slice(0, 3).join(" ") ?? "Item",
    category: categoryParen || item?.subtitle || "",
    filterCategory: filterCategoryFromProduct(
      item?.name?.includes("Coin") ? "Coins" : "",
      item?.name ?? "",
      item?.subtitle ?? "",
    ),
    channel: order.channel,
    total: formatInrAmount(order.totalAmount),
    payment: order.paymentStatus,
    paymentTone: paymentTone(order.paymentStatus),
    fulfilment: order.fulfilmentStatus,
    fulfilmentTone: fulfilmentTone(order.fulfilmentStatus),
  };
}

async function loadOrderDetail(orderId: string) {
  const order = await BilvaOrderModel.findOne({ orderId }).lean<LeanOrder | null>();
  if (!order) return null;

  const [customer, items, history] = await Promise.all([
    BilvaCustomerModel.findById(order.customerId).lean<LeanCustomer | null>(),
    BilvaOrderItemModel.find({ orderId: order._id }).lean<LeanItem[]>(),
    BilvaOrderHistoryModel.find({ orderId: order._id })
      .sort({ at: 1 })
      .lean<Array<{ title: string; detail: string; at: Date; kind: string; createdBy?: string }>>(),
  ]);

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const itemCount = items.reduce((sum, i) => sum + i.qty, 0);

  return {
    id: order.orderId,
    date: formatIstDate(order.createdAt),
    paymentLabel: order.paymentStatus,
    paymentMode: order.paymentMode || "manual",
    deliveryMode: order.deliveryMode || "manual",
    returnRequestedAt: order.returnRequestedAt,
    fulfilmentLabel: order.fulfilmentStatus,
    customer: {
      name: order.recipient?.name || customer?.name || "Unknown",
      phone: order.recipient?.phone || customer?.phone || "",
      email: order.recipient?.email || customer?.email || "",
    },
    shippingAddress: order.shippingAddress,
    shippingAddressLines: order.shippingAddressLines?.length
      ? order.shippingAddressLines
      : order.shippingAddress
        ? [order.shippingAddress]
        : [],
    pin: order.pin ?? "",
    deliveryNotes: order.deliveryNotes ?? "",
    items: items.map((item) => ({
      nameLines: splitProductName(item.name),
      subtitle: item.subtitle || "",
      sku: item.sku,
      purity: item.purity || "—",
      weight: item.weight || "",
      qty: item.qty,
      unitPrice: formatInr(item.unitPrice),
      lineTotal: formatInr(item.lineTotal),
    })),
    payment: {
      subtotalLabel: `Subtotal (${itemCount} item${itemCount === 1 ? "" : "s"})`,
      subtotal: formatInr(subtotal),
      packaging: formatInr(order.packaging),
      insurance: formatInr(order.insurance),
      discount: order.discountAmount ? formatInr(order.discountAmount) : "",
      coupon: order.couponCode || "",
      totalPaid: formatInr(order.totalAmount),
      statusTitle:
        order.paymentStatus === "Paid"
          ? order.paymentMode === "simulation"
            ? "Simulated payment"
            : "Payment recorded"
          : `Payment ${order.paymentStatus.toLowerCase()}`,
      statusDetail:
        order.paymentStatus === "Paid"
          ? order.paymentMode === "simulation"
            ? "Test order. No funds transferred."
            : "Receipt confirmed by staff."
          : "Awaiting payment confirmation.",
      transactionRef: order.paymentTransactionRef ?? "",
    },
    metalLock: Array.isArray(order.metalLock?.lines)
      ? {
          metal: order.metalLock.lines.map((l) => l.metal || "Fixed").join(", "),
          purity: order.metalLock.lines.map((l) => l.purity || "—").join(", "),
          rateLockedAt: order.metalLock.lines
            .map((l) => l.sku + " " + (l.ratePerGram ? formatInr(l.ratePerGram) + "/g" : "fixed"))
            .join(", "),
          lockedOn: formatIstDateTime(new Date(String(order.metalLock.pricedAt))) + " · " + order.metalLock.source,
        }
      : (order.metalLock ?? {
          metal: "—",
          purity: "—",
          rateLockedAt: "—",
          lockedOn: "—",
        }),
    kyc: order.kyc ?? {
      required: false,
      label: "No KYC decision recorded",
      detail: "No identity information was collected during checkout.",
    },
    history: history.map((h) => ({
      title: h.title,
      detail: h.detail,
      at: formatIstDateTime(h.at),
    })),
    staffNote: order.staffNote ?? {
      body: "",
      by: "Admin",
      at: formatIstDateTime(order.updatedAt),
    },
    internalActions: history.map((h) => h.title),
    courierName: order.courierName ?? null,
    trackingNumber: order.trackingNumber ?? null,
    delivery: await (async () => {
      const settings = await getOrCreateBilvaSettings();
      return {
        byPartner: order.deliveryMode === "partner" && settings.deliveryByPartner === true,
        partnerName: settings.deliveryPartnerName ?? "",
        trackingNumber: order.trackingNumber ?? "",
        status: order.fulfilmentStatus,
        statusUrlConfigured: Boolean(settings.deliveryStatusUrl),
        updatedAt: order.deliveryStatusUpdatedAt ? formatIstDateTime(order.deliveryStatusUpdatedAt) : null,
      };
    })(),
    dispatchDate: order.dispatchDate ?? null,
    shippingService: order.shippingService ?? null,
    customerNote: order.customerNote ?? null,
  };
}

/* ─── Dashboard ─────────────────────────────────────────────────────────── */

crmRouter.get(
  "/dashboard/overview",
  asyncHandler(async (_req, res) => {
    const todayStart = startOfIstDay();
    const tomorrowStart = addDays(todayStart, 1);
    const yesterdayStart = addDays(todayStart, -1);
    const weekStart = addDays(todayStart, -6);

    const [
      ordersToday,
      ordersYesterday,
      revenueTodayAgg,
      revenueYesterdayAgg,
      pendingFulfilment,
      pendingYesterday,
      productsNeedingAttention,
      productsNeedingYesterdayApprox,
      recentOrders,
      fulfilmentCounts,
      lowStockProducts,
      customersTotal,
      customersNewToday,
      packedReady,
      pendingCerts,
      goldRate,
      chartOrders,
    ] = await Promise.all([
      BilvaOrderModel.countDocuments({ createdAt: { $gte: todayStart, $lt: tomorrowStart } }),
      BilvaOrderModel.countDocuments({ createdAt: { $gte: yesterdayStart, $lt: todayStart } }),
      BilvaOrderModel.aggregate<{ total: number }>([
        {
          $match: {
            paymentStatus: "Paid",
            createdAt: { $gte: todayStart, $lt: tomorrowStart },
          },
        },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      BilvaOrderModel.aggregate<{ total: number }>([
        {
          $match: {
            paymentStatus: "Paid",
            createdAt: { $gte: yesterdayStart, $lt: todayStart },
          },
        },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      BilvaOrderModel.countDocuments({ fulfilmentStatus: { $in: [...PENDING_FULFILMENT] } }),
      BilvaOrderModel.countDocuments({
        fulfilmentStatus: { $in: [...PENDING_FULFILMENT] },
        updatedAt: { $lt: todayStart },
      }),
      BilvaProductModel.find({}).lean<LeanProduct[]>(),
      Promise.resolve(0),
      BilvaOrderModel.find({}).sort({ createdAt: -1 }).limit(5).lean<LeanOrder[]>(),
      BilvaOrderModel.aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$fulfilmentStatus", count: { $sum: 1 } } },
      ]),
      BilvaProductModel.find(lowStockFilter).sort({ stock: 1 }).limit(8).lean<LeanProduct[]>(),
      BilvaCustomerModel.countDocuments({}),
      BilvaCustomerModel.countDocuments({ createdAt: { $gte: todayStart, $lt: tomorrowStart } }),
      BilvaOrderModel.countDocuments({ fulfilmentStatus: "Packed" }),
      BilvaCertificateModel.countDocuments({ status: "Pending" }),
      BilvaMetalRateModel.findOne({ metal: "Gold" }).sort({ updatedAt: -1 }).lean<{
        updatedAt: Date;
        ratePerGram: number;
        purity: string;
      } | null>(),
      BilvaOrderModel.find({
        createdAt: { $gte: weekStart, $lt: tomorrowStart },
      })
        .select("createdAt totalAmount paymentStatus")
        .lean<Array<{ createdAt: Date; totalAmount: number; paymentStatus: string }>>(),
    ]);

    void productsNeedingYesterdayApprox;

    const attentionProducts = productsNeedingAttention.filter(productNeedsAttention);
    const revenueToday = revenueTodayAgg[0]?.total ?? 0;
    const revenueYesterday = revenueYesterdayAgg[0]?.total ?? 0;

    const pct = (cur: number, prev: number) => {
      if (prev === 0) return cur === 0 ? "0%" : "+100%";
      const delta = ((cur - prev) / prev) * 100;
      const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
      return `${sign}${Math.abs(Math.round(delta))}%`;
    };
    const absDelta = (cur: number, prev: number) => {
      const d = cur - prev;
      if (d === 0) return "0";
      return d > 0 ? `+${d}` : `−${Math.abs(d)}`;
    };

    const chartMap = new Map<string, { orders: number; revenue: number }>();
    for (let i = 0; i < 7; i += 1) {
      const day = addDays(weekStart, i);
      chartMap.set(formatIstChartDay(day), { orders: 0, revenue: 0 });
    }
    for (const o of chartOrders) {
      const key = formatIstChartDay(o.createdAt);
      const bucket = chartMap.get(key);
      if (!bucket) continue;
      bucket.orders += 1;
      if (o.paymentStatus === "Paid") bucket.revenue += o.totalAmount;
    }
    const chart = [...chartMap.entries()].map(([day, v]) => ({
      day,
      orders: v.orders,
      revenue: Math.round((v.revenue / 100000) * 100) / 100,
    }));

    const totalOrdersForMix = fulfilmentCounts.reduce((s, r) => s + r.count, 0) || 1;
    const pendingMix = fulfilmentCounts
      .filter((r) => ["New", "Packing", "Ready to pack", "Ready to ship"].includes(r._id))
      .reduce((s, r) => s + r.count, 0);
    const packedMix = fulfilmentCounts.find((r) => r._id === "Packed")?.count ?? 0;
    const shippedMix = fulfilmentCounts
      .filter((r) => ["Shipped", "Delivered"].includes(r._id))
      .reduce((s, r) => s + r.count, 0);

    const recentCustomerIds = recentOrders.map((o) => o.customerId);
    const recentItems = await BilvaOrderItemModel.find({
      orderId: { $in: recentOrders.map((o) => o._id) },
    }).lean<Array<LeanItem & { orderId: unknown }>>();
    const recentCustomers = await BilvaCustomerModel.find({
      _id: { $in: recentCustomerIds },
    }).lean<LeanCustomer[]>();
    const customerById = new Map(recentCustomers.map((c) => [String(c._id), c]));
    const firstItemByOrder = new Map<string, LeanItem>();
    for (const item of recentItems) {
      const key = String(item.orderId);
      if (!firstItemByOrder.has(key)) firstItemByOrder.set(key, item);
    }

    const actionItems: Array<{
      title: string;
      detail: string;
      href: string;
      cta: string;
      tone: "positive" | "amber";
    }> = [];
    if (packedReady > 0) {
      actionItems.push({
        title: `${packedReady} order${packedReady === 1 ? "" : "s"} to dispatch`,
        detail: "Packed and ready for shipment.",
        href: "/orders?fulfilment=Packed",
        cta: "Dispatch now",
        tone: "positive",
      });
    }
    if (goldRate) {
      const ageMs = Date.now() - new Date(goldRate.updatedAt).getTime();
      if (ageMs > 12 * 60 * 60 * 1000) {
        actionItems.push({
          title: "Gold rate delayed",
          detail: `Last update: ${formatIstDateTime(goldRate.updatedAt)}.`,
          href: "/metal-rates",
          cta: "Update rate",
          tone: "amber",
        });
      }
    } else {
      actionItems.push({
        title: "Gold rate missing",
        detail: "No gold rate configured yet.",
        href: "/metal-rates",
        cta: "Update rate",
        tone: "amber",
      });
    }
    if (pendingCerts > 0) {
      actionItems.push({
        title: `${pendingCerts} certificate${pendingCerts === 1 ? "" : "s"} to review`,
        detail: "Pending verification and approval.",
        href: "/certificates",
        cta: "Review now",
        tone: "positive",
      });
    }

    res.json({
      kpis: [
        {
          label: "Orders today",
          value: String(ordersToday),
          delta: pct(ordersToday, ordersYesterday),
          deltaLabel: "vs yesterday",
          trend: ordersToday >= ordersYesterday ? "up" : "down",
          tone: "positive",
        },
        {
          label: "Revenue today",
          value: formatInrCompact(revenueToday),
          delta: pct(revenueToday, revenueYesterday),
          deltaLabel: "vs yesterday",
          trend: revenueToday >= revenueYesterday ? "up" : "down",
          tone: "positive",
        },
        {
          label: "Pending fulfillment",
          value: String(pendingFulfilment),
          delta: absDelta(pendingFulfilment, pendingYesterday),
          deltaLabel: "vs yesterday",
          trend: pendingFulfilment >= pendingYesterday ? "up" : "down",
          tone: "amber",
        },
        {
          label: "Items needing attention",
          value: String(attentionProducts.length),
          delta: absDelta(attentionProducts.length, Math.max(0, attentionProducts.length - 2)),
          deltaLabel: "vs yesterday",
          trend: "down",
          tone: "negative",
        },
      ],
      chart,
      actionItems,
      recentOrders: recentOrders.map((o) => {
        const customer = customerById.get(String(o.customerId));
        const item = firstItemByOrder.get(String(o._id));
        return {
          id: o.orderId,
          customer: customer?.name ?? "Unknown",
          item: item?.name ?? "Item",
          amount: formatInr(o.totalAmount),
          status:
            o.fulfilmentStatus === "New" || o.fulfilmentStatus === "Packing" ? "Pending" : o.fulfilmentStatus,
        };
      }),
      fulfillment: [
        {
          label: "Pending",
          value: Math.round((pendingMix / totalOrdersForMix) * 100),
          count: `${pendingMix} (${Math.round((pendingMix / totalOrdersForMix) * 100)}%)`,
          color: "#f0a410",
        },
        {
          label: "Packed",
          value: Math.round((packedMix / totalOrdersForMix) * 100),
          count: `${packedMix} (${Math.round((packedMix / totalOrdersForMix) * 100)}%)`,
          color: "#5aaf2e",
        },
        {
          label: "Shipped",
          value: Math.round((shippedMix / totalOrdersForMix) * 100),
          count: `${shippedMix} (${Math.round((shippedMix / totalOrdersForMix) * 100)}%)`,
          color: "#0f5a22",
        },
      ],
      inventoryWatch: lowStockProducts.map((p) => ({
        item: p.name,
        available: p.stock,
        status: p.stock <= (p.lowStockAt ?? 10) ? "Low stock" : "OK",
      })),
      customers: {
        total: customersTotal,
        newToday: customersNewToday,
      },
    });
  }),
);

/* ─── Orders ────────────────────────────────────────────────────────────── */

crmRouter.get(
  "/orders/export",
  asyncHandler(async (req, res) => {
    const ids = String(req.query.ids || "")
      .split(",")
      .filter(Boolean);
    const orders = await BilvaOrderModel.find(ids.length ? { orderId: { $in: ids } } : {})
      .sort({ createdAt: -1 })
      .lean<LeanOrder[]>();
    const customers = await BilvaCustomerModel.find({
      _id: { $in: orders.map((o) => o.customerId) },
    }).lean<LeanCustomer[]>();
    const items = await BilvaOrderItemModel.find({
      orderId: { $in: orders.map((o) => o._id) },
    }).lean<Array<LeanItem & { orderId: unknown }>>();
    const customerById = new Map(customers.map((c) => [String(c._id), c]));
    const firstItem = new Map<string, LeanItem>();
    for (const item of items) {
      const key = String(item.orderId);
      if (!firstItem.has(key)) firstItem.set(key, item);
    }

    const header = ["Order ID", "Date", "Customer", "Phone", "Item", "Channel", "Total", "Payment", "Fulfilment"];
    const lines = [header.join(",")];
    for (const order of orders) {
      const customer = customerById.get(String(order.customerId));
      const item = firstItem.get(String(order._id));
      lines.push(
        [
          csvEscape(order.orderId),
          csvEscape(formatIstDate(order.createdAt)),
          csvEscape(customer?.name ?? ""),
          csvEscape(customer?.phone ?? ""),
          csvEscape(item?.name ?? ""),
          csvEscape(order.channel),
          csvEscape(order.totalAmount),
          csvEscape(order.paymentStatus),
          csvEscape(order.fulfilmentStatus),
        ].join(","),
      );
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="bilva-orders.csv"');
    res.send(lines.join("\n"));
  }),
);

crmRouter.post(
  "/orders/bulk/ready-to-pack",
  validate({
    body: z.object({
      orderIds: z.array(z.string().min(1)).min(1),
      notifyCustomers: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { orderIds, notifyCustomers } = req.body as {
      orderIds: string[];
      notifyCustomers?: boolean;
    };
    const ids = [...new Set(orderIds)];
    await mongoose.connection.transaction(async () => {
      for (const id of ids) {
        const eligible = await BilvaOrderModel.exists({
          orderId: id,
          paymentStatus: "Paid",
          fulfilmentStatus: "Packing",
        });
        if (!eligible) throw ApiError.conflict("Only paid orders in Packing are eligible");
        await moveOrder(id, {
          source: "admin",
          fulfilmentStatus: "Ready to pack",
          createdBy: req.user!.sub,
          notify: notifyCustomers,
        });
      }
    });
    res.json({ updated: ids.length, orderIds: ids });
  }),
);

crmRouter.get(
  "/orders",
  validate({
    query: z.object({
      q: z.string().optional(),
      fulfilment: z.string().optional(),
      payment: z.string().optional(),
      category: z.string().optional(),
      channel: z.string().optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      page: z.coerce.number().int().min(1).optional().default(1),
      perPage: z.coerce.number().int().min(1).max(100).optional().default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as {
      q?: string;
      fulfilment?: string;
      payment?: string;
      category?: string;
      channel?: string;
      from?: string;
      to?: string;
      page: number;
      perPage: number;
    };

    const filter: Record<string, unknown> = {};
    if (query.fulfilment) filter.fulfilmentStatus = query.fulfilment;
    if (query.payment) filter.paymentStatus = query.payment;
    if (query.channel) filter.channel = { $in: query.channel.split(",") };
    if (query.from || query.to) {
      const createdAt: Record<string, Date> = {};
      if (query.from) createdAt.$gte = new Date(query.from);
      if (query.to) {
        const to = new Date(query.to);
        to.setHours(23, 59, 59, 999);
        createdAt.$lte = to;
      }
      filter.createdAt = createdAt;
    }

    if (query.q) {
      const q = query.q.trim();
      const matchingCustomers = await BilvaCustomerModel.find({
        $or: [
          { name: new RegExp(literal(q), "i") },
          { phone: new RegExp(literal(q), "i") },
          { email: new RegExp(literal(q), "i") },
        ],
      })
        .select("_id")
        .lean();
      filter.$or = [
        { orderId: new RegExp(literal(q), "i") },
        { customerId: { $in: matchingCustomers.map((c) => c._id) } },
      ];
    }

    if (query.category) {
      const categories = query.category.split(",").map((x) => new RegExp(literal(x.replace(/s$/i, "")), "i"));
      const ids = await BilvaOrderItemModel.distinct("orderId", {
        $or: ["category", "name", "subtitle"].map((k) => ({ [k]: { $in: categories } })),
      });
      filter._id = { $in: ids };
    }
    const [allCount, needsAction, readyToShip, completed] = await Promise.all([
      BilvaOrderModel.countDocuments({}),
      BilvaOrderModel.countDocuments({ fulfilmentStatus: { $in: [...NEEDS_ACTION_FULFILMENT] } }),
      BilvaOrderModel.countDocuments({ fulfilmentStatus: "Ready to ship" }),
      BilvaOrderModel.countDocuments({ fulfilmentStatus: "Delivered" }),
    ]);

    const total = await BilvaOrderModel.countDocuments(filter);
    const pages = Math.max(1, Math.ceil(total / query.perPage));
    const page = Math.min(query.page, pages);
    const slice = await BilvaOrderModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * query.perPage)
      .limit(query.perPage)
      .lean<LeanOrder[]>();
    const allItems = await BilvaOrderItemModel.find({ orderId: { $in: slice.map((o) => o._id) } }).lean();
    const firstItemByOrder = new Map<string, LeanItem>();
    for (const item of allItems)
      if (!firstItemByOrder.has(String(item.orderId))) firstItemByOrder.set(String(item.orderId), item);
    const customers = await BilvaCustomerModel.find({
      _id: { $in: slice.map((o) => o.customerId) },
    }).lean<LeanCustomer[]>();
    const customerById = new Map(customers.map((c) => [String(c._id), c]));

    const items = await Promise.all(
      slice.map((order) =>
        buildOrderRow(
          order,
          customerById.get(String(order.customerId)) ?? null,
          firstItemByOrder.get(String(order._id)) ?? null,
        ),
      ),
    );

    res.json({
      items,
      stats: [
        { label: "All orders", value: String(allCount), icon: "cart" },
        { label: "Needs action", value: String(needsAction), icon: "alert" },
        { label: "Ready to ship", value: String(readyToShip), icon: "box" },
        { label: "Completed", value: String(completed), icon: "check" },
      ],
      total,
      page,
      perPage: query.perPage,
      pages,
    });
  }),
);

crmRouter.get(
  "/orders/:orderId",
  asyncHandler(async (req, res) => {
    const detail = await loadOrderDetail(String(req.params.orderId));
    if (!detail) throw ApiError.notFound("Order not found");
    res.json(detail);
  }),
);

crmRouter.post(
  "/orders/quote",
  validate({ body: z.object({ items: linesSchema }) }),
  asyncHandler(async (req, res) => {
    res.json(await pricedLines(req.body.items, await ratesForOrderPricing()));
  }),
);
crmRouter.post(
  "/orders",
  validate({ body: storeSchema }),
  asyncHandler(async (req, res) => {
    const identity = requestIdentity(req, "store-order");
    const rates = await ratesForOrderPricing();
    await runIdempotent(req, res, "store-order", async () => {
      const order = await createPurchase(req.body, rates, identity);
      return { status: 201, body: await loadOrderDetail(order.orderId) };
    });
  }),
);
crmRouter.post(
  "/orders/:orderId/actions",
  validate({ body: actionSchema }),
  asyncHandler(async (req, res) => {
    const id = String(req.params.orderId);
    await mongoose.connection.transaction(async () => {
      const order = await BilvaOrderModel.findOne({ orderId: id });
      if (!order) throw ApiError.notFound("Order not found");
      await changeOrder(order, req.body, true, req.user!.sub);
    });
    res.json(await loadOrderDetail(id));
  }),
);

crmRouter.patch(
  "/orders/:orderId/fulfilment",
  validate({
    body: z.object({
      fulfilmentStatus: z.enum(BILVA_FULFILMENT_STATUSES),
      note: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const order = await BilvaOrderModel.findOne({ orderId: String(req.params.orderId) });
    if (!order) throw ApiError.notFound("Order not found");
    const { fulfilmentStatus, note } = req.body as {
      fulfilmentStatus: (typeof BILVA_FULFILMENT_STATUSES)[number];
      note?: string;
    };
    await applyDeliveryUpdate(order, { source: "admin", fulfilmentStatus, note, createdBy: req.user!.sub });
    const detail = await loadOrderDetail(order.orderId);
    res.json(detail);
  }),
);

crmRouter.post(
  "/orders/:orderId/dispatch",
  validate({
    body: z.object({
      courierName: z.string().min(1),
      trackingNumber: z.string().min(1),
      dispatchDate: z.string().min(1),
      shippingService: z.string().min(1),
      customerNote: z.string().optional(),
      sendUpdate: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const order = await BilvaOrderModel.findOne({ orderId: String(req.params.orderId) });
    if (!order) throw ApiError.notFound("Order not found");
    const body = req.body as {
      courierName: string;
      trackingNumber: string;
      dispatchDate: string;
      shippingService: string;
      customerNote?: string;
      sendUpdate?: boolean;
    };
    await applyDeliveryUpdate(order, {
      source: "admin",
      fulfilmentStatus: "Shipped",
      trackingNumber: body.trackingNumber,
      courierName: body.courierName,
      dispatchDate: body.dispatchDate,
      shippingService: body.shippingService,
      note: body.customerNote,
      notify: body.sendUpdate,
      createdBy: req.user!.sub,
    });
    const detail = await loadOrderDetail(order.orderId);
    res.json(detail);
  }),
);

crmRouter.patch(
  "/orders/:orderId/delivery",
  validate({
    body: z.object({
      trackingNumber: z.string().trim().max(80).optional(),
      fulfilmentStatus: z.enum(BILVA_FULFILMENT_STATUSES),
      note: z.string().trim().max(500).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const order = await BilvaOrderModel.findOne({ orderId: String(req.params.orderId) });
    if (!order) throw ApiError.notFound("Order not found");
    const body = req.body as {
      trackingNumber?: string;
      fulfilmentStatus: (typeof BILVA_FULFILMENT_STATUSES)[number];
      note?: string;
    };
    await applyDeliveryUpdate(order, {
      trackingNumber: body.trackingNumber ?? order.trackingNumber ?? "",
      fulfilmentStatus: body.fulfilmentStatus,
      note: body.note,
      source: "admin",
      createdBy: req.user?.sub,
    });
    res.json(await loadOrderDetail(order.orderId));
  }),
);

crmRouter.post(
  "/orders/:orderId/delivery/refresh",
  asyncHandler(async (req, res) => {
    const order = await pollOrderDelivery(String(req.params.orderId));
    res.json(await loadOrderDetail(order.orderId));
  }),
);

/* ─── Products ──────────────────────────────────────────────────────────── */

crmRouter.get(
  "/products/export",
  asyncHandler(async (_req, res) => {
    const rates = await loadStoredRates();
    const products = await BilvaProductModel.find({}).sort({ sku: 1 }).lean<LeanProduct[]>();
    const header = ["SKU", "Name", "Category", "Stock", "Price", "Price Type", "Status", "HSN", "Documentation"];
    const lines = [header.join(",")];
    for (const p of products) {
      lines.push(
        [
          csvEscape(p.sku),
          csvEscape(p.name),
          csvEscape(p.category),
          csvEscape(p.stock),
          csvEscape(quoteProduct(p, rates)?.price ?? ""),
          csvEscape(p.priceType),
          csvEscape(p.status),
          csvEscape(p.hsn),
          csvEscape(p.documentation),
        ].join(","),
      );
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="bilva-products.csv"');
    res.send(lines.join("\n"));
  }),
);

crmRouter.get(
  "/products",
  validate({
    query: z.object({
      q: z.string().optional(),
      category: z.string().optional(),
      status: z.string().optional(),
      documentation: z.string().optional(),
      lowStockOnly: z
        .union([z.literal("true"), z.literal("false"), z.boolean()])
        .optional()
        .transform((v) => v === true || v === "true"),
      page: z.coerce.number().int().min(1).optional().default(1),
      perPage: z.coerce.number().int().min(1).max(200).optional().default(50),
    }),
  }),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as {
      q?: string;
      category?: string;
      status?: string;
      documentation?: string;
      lowStockOnly?: boolean;
      page: number;
      perPage: number;
    };
    const filter: Record<string, unknown> = {};
    if (query.category) {
      const cat = await BilvaCategoryModel.findOne({ name: query.category }).lean();
      if (cat && !cat.parentId) {
        const children = await BilvaCategoryModel.find({ parentId: cat.pub_id }).select("name").lean();
        filter.category = { $in: [cat.name, ...children.map((child) => child.name)] };
      } else {
        filter.category = query.category;
      }
    }
    if (query.status) filter.status = query.status;
    if (query.documentation) filter.documentation = query.documentation;
    if (query.lowStockOnly) Object.assign(filter, lowStockFilter);
    if (query.q) {
      const re = new RegExp(literal(query.q.trim()), "i");
      filter.$or = [{ name: re }, { sku: re }, { category: re }];
    }

    const [total, items, all, active, lowStock, allForIncomplete] = await Promise.all([
      BilvaProductModel.countDocuments(filter),
      BilvaProductModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip((query.page - 1) * query.perPage)
        .limit(query.perPage)
        .lean<LeanProduct[]>(),
      BilvaProductModel.countDocuments({}),
      BilvaProductModel.countDocuments({ status: "Published" }),
      BilvaProductModel.countDocuments(lowStockFilter),
      BilvaProductModel.find({})
        .select("documentation hsn box")
        .lean<Array<{ documentation: string; hsn: string; box: string }>>(),
    ]);

    const rates = await loadStoredRates();
    const incomplete = allForIncomplete.filter(productNeedsAttention).length;
    const pages = Math.max(1, Math.ceil(total / query.perPage));

    res.json({
      items: items.map((p) => ({ ...serializeProduct(p), price: quoteProduct(p, rates)?.price ?? 0 })),
      stats: [
        { label: "All products", value: String(all), icon: "layers", warn: false },
        { label: "Active", value: String(active), icon: "check", warn: false },
        { label: "Low stock", value: String(lowStock), icon: "alert", warn: true },
        {
          label: "Incomplete shipping data",
          value: String(incomplete),
          icon: "truck",
          warn: true,
        },
      ],
      total,
      page: query.page,
      perPage: query.perPage,
      pages,
    });
  }),
);

const pricePreviewBody = z.object({
  metalWeightG: z.number().min(0),
  metalRatePerGram: z.number().min(0),
  convenienceFee: z.number().min(0).optional(),
  packagingFee: z.number().min(0).optional(),
  insuranceCost: z.number().min(0).optional(),
  insuranceCoveredByBilva: z.boolean().optional(),
  shippingFee: z.number().min(0).optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  gstPercent: z.number().min(0).optional(),
});

crmRouter.post(
  "/products/price-preview",
  validate({ body: pricePreviewBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof pricePreviewBody>;
    res.json(computeProductPricing(body));
  }),
);

const draftBasicsBody = z.object({
  metal: z.enum(BILVA_METALS),
  name: z.string().min(1),
  sku: skuSchema.transform((s) => s.toUpperCase()),
  productType: z.string().min(1),
  collection: z.string().optional(),
  shortDescription: z.string().min(1),
  tags: z.array(z.string()).optional(),
  featuredOnStorefront: z.boolean().optional(),
  status: z.literal("Draft").optional(),
});

const PRODUCT_TYPE_SKU_CODES: Record<string, string> = {
  "Gold coin": "GC",
  "Gold bar": "GB",
  "Gold jewellery": "GJ",
  "Silver coin": "SC",
  "Silver bar": "SB",
  "Silver articles": "SA",
};

function skuPrefixForProductType(productType: string) {
  const code =
    PRODUCT_TYPE_SKU_CODES[productType] ||
    productType
      .split(/\s+/)
      .map((w) => w[0] || "")
      .join("")
      .toUpperCase()
      .slice(0, 3) ||
    "PR";
  return `BLW-${
    String(code)
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 3) || "PR"
  }-`;
}

crmRouter.get(
  "/products/next-sku",
  validate({
    query: z.object({
      productType: z.string().min(1),
    }),
  }),
  asyncHandler(async (req, res) => {
    const productType = String((req.query as { productType: string }).productType);
    const prefix = skuPrefixForProductType(productType);
    const existing = await BilvaProductModel.find({ sku: new RegExp(`^${prefix}\\d+$`, "i") })
      .select("sku")
      .lean<Array<{ sku: string }>>();
    let max = 0;
    for (const row of existing) {
      const match = row.sku.toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`, "i"));
      if (match?.[1]) max = Math.max(max, Number.parseInt(match[1], 10));
    }
    const next = max + 1;
    const sku = `${prefix}${String(next).padStart(3, "0")}`;
    res.json({
      sku,
      prefix,
      nextNumber: next,
      productType,
    });
  }),
);

crmRouter.post(
  "/products/drafts",
  validate({ body: draftBasicsBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof draftBasicsBody>;
    const exists = await BilvaProductModel.findOne({ sku: body.sku }).lean();
    if (exists) throw ApiError.conflict("SKU already exists");

    const thumb = thumbFromWizard(body.metal, body.productType);
    const detailLine = body.shortDescription.trim() || (body.metal ? `${body.metal}` : "");

    const { collection, ...rest } = body;
    const product = await BilvaProductModel.create({
      ...rest,
      collectionName: collection,
      category: body.productType,
      categoryId: await resolveCategory(body.productType),
      detailLine,
      metalLine: "—",
      thumb,
      stock: 0,
      price: 0,
      priceType: "Fixed",
      status: body.status ?? "Draft",
      wizardStep: 1,
      tags: body.tags ?? [],
    });
    res.status(201).json(serializeProduct(product.toObject() as LeanProduct));
  }),
);

crmRouter.get(
  "/products/drafts/:id",
  asyncHandler(async (req, res) => {
    const product = await findProductByIdOrSku(String(req.params.id));
    if (!product) throw ApiError.notFound("Product draft not found");
    const lean = product.toObject() as LeanProduct;
    res.json({
      ...serializeProduct(lean),
      readiness: productReadiness(lean),
    });
  }),
);

const draftBasicsPatch = draftBasicsBody.partial().omit({ sku: true });

crmRouter.patch(
  "/products/drafts/:id/basics",
  validate({ body: draftBasicsPatch }),
  asyncHandler(async (req, res) => {
    const product = await findProductByIdOrSku(String(req.params.id));
    if (!product) throw ApiError.notFound("Product draft not found");

    const body = req.body as z.infer<typeof draftBasicsPatch>;
    if (body.name != null) product.name = body.name;
    if (body.productType != null) {
      product.productType = body.productType;
      product.category = body.productType;
      product.categoryId = await resolveCategory(body.productType);
    }
    if (body.collection != null) product.collectionName = body.collection;
    if (body.shortDescription != null) {
      product.shortDescription = body.shortDescription;
      product.detailLine = body.shortDescription.trim();
    }
    if (body.tags != null) product.tags = body.tags;
    if (body.featuredOnStorefront != null) product.featuredOnStorefront = body.featuredOnStorefront;
    if (body.metal != null) product.metal = body.metal;
    if (body.status != null && product.status !== "Published") product.status = body.status;
    if (body.metal != null || body.productType != null) {
      const metal = product.metal ?? body.metal;
      const productType = product.productType ?? body.productType ?? "";
      if (metal && productType) product.thumb = thumbFromWizard(metal, productType);
    }
    product.wizardStep = Math.max(product.wizardStep ?? 1, 1);
    await saveRevision(product);
    res.json(serializeProduct(product.toObject() as LeanProduct));
  }),
);

const draftDetailsBody = z.object({
  hsn: z.string().trim().max(16).optional(),
  metal: z.enum(BILVA_METALS).optional(),
  purity: z.string().optional(),
  metalWeightG: z.number().min(0).optional(),
  finish: z.string().optional(),
  design: z.string().optional(),
  shape: z.string().optional(),
  hallmarkRef: z.string().optional(),
  stock: z.number().int().min(0).optional(),
  lowStockAt: z.number().min(0).optional(),
  inStock: z.boolean().optional(),
  packWeight: z.number().min(0).optional(),
  packLengthCm: z.number().min(0).optional(),
  packWidthCm: z.number().min(0).optional(),
  packHeightCm: z.number().min(0).optional(),
});

crmRouter.patch(
  "/products/drafts/:id/details",
  validate({ body: draftDetailsBody }),
  asyncHandler(async (req, res) => {
    const product = await findProductByIdOrSku(String(req.params.id));
    if (!product) throw ApiError.notFound("Product draft not found");

    const body = req.body as z.infer<typeof draftDetailsBody>;
    if (body.metal != null && !product.metal) product.metal = body.metal;
    if (body.purity != null) product.purity = body.purity;
    if (body.metalWeightG != null) {
      product.metalWeightG = body.metalWeightG;
      product.metalLine = `Metal wt: ${body.metalWeightG}g`;
    }
    if (body.hsn != null) product.hsn = body.hsn;
    if (body.finish != null) product.finish = body.finish;
    if (body.design != null) product.design = body.design;
    if (body.shape != null) product.shape = body.shape;
    if (body.hallmarkRef != null) product.hallmarkRef = body.hallmarkRef;
    if (body.stock != null) product.stock = body.stock;
    if (body.lowStockAt != null) product.lowStockAt = body.lowStockAt;
    if (body.inStock != null) product.inStock = body.inStock;
    if (body.packWeight != null) product.packWeight = body.packWeight;
    if (body.packLengthCm != null) product.packLengthCm = body.packLengthCm;
    if (body.packWidthCm != null) product.packWidthCm = body.packWidthCm;
    if (body.packHeightCm != null) product.packHeightCm = body.packHeightCm;

    const box = formatBoxFromDims(product.packLengthCm, product.packWidthCm, product.packHeightCm);
    if (box) product.box = box;

    if (product.metal && product.purity && !product.shortDescription?.trim()) {
      product.detailLine = `${product.metal} · ${product.purity}`;
    }

    product.wizardStep = Math.max(product.wizardStep ?? 1, 2);
    await saveRevision(product);
    res.json(serializeProduct(product.toObject() as LeanProduct));
  }),
);

const draftPricingBody = z.object({
  convenienceFee: z.number().min(0).optional(),
  packagingFee: z.number().min(0).optional(),
  insuranceCost: z.number().min(0).optional(),
  insuranceCoveredByBilva: z.boolean().optional(),
  shippingFee: z.number().min(0).optional(),
  saleEnabled: z.boolean().optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  saleStarts: z.coerce.date().nullable().optional(),
  saleEnds: z.coerce.date().nullable().optional(),
  saleMode: z.enum(BILVA_SALE_MODES).optional(),
  metalRatePerGram: z.number().min(0).optional(),
  gstPercent: z.number().min(0).optional(),
});

crmRouter.patch(
  "/products/drafts/:id/pricing",
  validate({ body: draftPricingBody }),
  asyncHandler(async (req, res) => {
    const product = await findProductByIdOrSku(String(req.params.id));
    if (!product) throw ApiError.notFound("Product draft not found");

    const body = req.body as z.infer<typeof draftPricingBody>;
    if (body.convenienceFee != null) product.convenienceFee = body.convenienceFee;
    if (body.packagingFee != null) product.packagingFee = body.packagingFee;
    if (body.insuranceCost != null) product.insuranceCost = body.insuranceCost;
    if (body.insuranceCoveredByBilva != null) product.insuranceCoveredByBilva = body.insuranceCoveredByBilva;
    if (body.shippingFee != null) product.shippingFee = body.shippingFee;
    if (body.saleEnabled != null) product.saleEnabled = body.saleEnabled;
    if (body.discountPercent != null) product.discountPercent = body.discountPercent;
    if (body.saleStarts !== undefined) product.saleStarts = body.saleStarts;
    if (body.saleEnds !== undefined) product.saleEnds = body.saleEnds;
    if (body.saleMode != null) product.saleMode = body.saleMode;
    if (body.metalRatePerGram != null) {
      const quote = quoteProduct({ ...product.toObject(), priceType: "Live-rate" }, await loadStoredRates());
      if (!quote?.ratePerGram) throw ApiError.businessRule("No active rate for this metal and purity.");
      product.metalRatePerGram = quote.ratePerGram;
    }
    if (body.gstPercent != null) product.gstPercent = body.gstPercent;

    if (
      product.saleMode === "schedule" &&
      product.saleEnds &&
      product.saleStarts &&
      product.saleEnds <= product.saleStarts
    )
      throw ApiError.badRequest("Sale end must follow start");
    const pricing = pricingFromProduct(product.toObject() as LeanProduct);
    if (pricing) {
      product.price = pricing.sellingPrice;
      if (product.metal === "Gold" || product.metal === "Silver") {
        product.priceType = "Live-rate";
      }
    }

    product.wizardStep = Math.max(product.wizardStep ?? 1, 3);
    await saveRevision(product);
    res.json(serializeProduct(product.toObject() as LeanProduct));
  }),
);

const photoSchema = z.object({
  url: z.string().min(1),
  caption: z.string().nullable().optional(),
  isCover: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

const documentSchema = z.object({
  name: z.string().min(1),
  url: z.string().optional().nullable(),
  status: z.enum(BILVA_PRODUCT_DOC_STATUSES).optional().default("Pending"),
});

const draftMediaBody = z.object({
  photos: z.array(photoSchema).max(8).optional(),
  documents: z.array(documentSchema).optional(),
  hallmarkRef: z.string().optional(),
  showCertificateOnPage: z.boolean().optional(),
  publishTo: z.string().optional(),
  visibleInSearch: z.boolean().optional(),
});

crmRouter.patch(
  "/products/drafts/:id/media",
  validate({ body: draftMediaBody }),
  asyncHandler(async (req, res) => {
    const product = await findProductByIdOrSku(String(req.params.id));
    if (!product) throw ApiError.notFound("Product draft not found");

    const body = req.body as z.infer<typeof draftMediaBody>;
    if (body.photos != null) product.set("photos", body.photos);
    if (body.documents) {
      for (const doc of body.documents) {
        if (
          !doc.url ||
          !(await FileModel.exists({ url: doc.url, folder: "certificates", status: "uploaded", deletedAt: null }))
        )
          throw ApiError.badRequest("Use an uploaded certificate.");
      }
    }

    if (body.documents != null) {
      product.set("documents", body.documents);
      product.documentation = documentationFromDocuments(body.documents);
    }
    if (body.hallmarkRef != null) product.hallmarkRef = body.hallmarkRef;
    if (body.showCertificateOnPage != null) product.showCertificateOnPage = body.showCertificateOnPage;
    if (body.publishTo != null) product.publishTo = body.publishTo;
    if (body.visibleInSearch != null) product.visibleInSearch = body.visibleInSearch;

    if (body.documents == null && product.documents?.length) {
      product.documentation = documentationFromDocuments(product.documents.map((d) => ({ status: d.status })));
    }

    product.wizardStep = Math.max(product.wizardStep ?? 1, 4);
    await saveRevision(product);
    res.json(serializeProduct(product.toObject() as LeanProduct));
  }),
);

crmRouter.post(
  "/products/drafts/:id/publish",
  asyncHandler(async (req, res) => {
    const product = await findProductByIdOrSku(String(req.params.id));
    if (!product) throw ApiError.notFound("Product draft not found");

    const lean = product.toObject() as LeanProduct;
    const readiness = productReadiness(lean);
    if (!readiness.basics || !readiness.details || !readiness.pricing || !readiness.photos) {
      throw ApiError.badRequest("Product is not ready to publish — complete all wizard steps");
    }

    for (const doc of product.documents) {
      if (
        doc.status !== "Pending" &&
        (!doc.url ||
          !(await FileModel.exists({ url: doc.url, folder: "certificates", status: "uploaded", deletedAt: null })))
      )
        throw ApiError.badRequest("Only uploaded certificates can be published.");
    }
    if (product.pendingRevision?.fields?.stock != null) {
      const stored = await BilvaProductModel.findById(product._id).lean();
      if (stored?.stock !== product.pendingRevision.baseStock)
        throw ApiError.conflict("Stock changed since editing. Review inventory before publishing.");
    }
    product.categoryId = await resolveCategory(product.category);
    const quote = quoteProduct(product, await loadStoredRates());
    if (!quote || quote.price <= 0)
      throw ApiError.badRequest("A positive price and matching metal rate are required.");
    product.price = quote.price;
    if (quote.ratePerGram) product.metalRatePerGram = quote.ratePerGram;
    product.status = "Published";
    product.wizardStep = 4;
    product.pendingRevision = undefined;
    product.$where = { updatedAt: product.updatedAt };
    await mongoose.connection.transaction(async () => {
      await product.save();
      for (const doc of product.documents) {
        if (!doc.url) continue;
        await BilvaCertificateModel.updateOne(
          { productId: product._id, fileUrl: doc.url },
          {
            $set: { sku: product.sku, title: doc.name, status: doc.status === "Pending" ? "Pending" : "Approved" },
          },
          { upsert: true },
        );
      }
    });
    notifyLandingRevalidate();
    res.json(serializeProduct(product.toObject() as LeanProduct));
  }),
);

crmRouter.get(
  "/products/:sku",
  asyncHandler(async (req, res) => {
    const product = await BilvaProductModel.findOne({ sku: String(req.params.sku) }).lean<LeanProduct | null>();
    if (!product) throw ApiError.notFound("Product not found");
    res.json({ ...serializeProduct(product), price: quoteProduct(product, await loadStoredRates())?.price ?? 0 });
  }),
);

const productWizardOptional = z
  .object({
    metal: z.enum(BILVA_METALS).optional(),
    productType: z.string().optional(),
    collection: z.string().optional(),
    shortDescription: z.string().optional(),
    tags: z.array(z.string()).optional(),
    featuredOnStorefront: z.boolean().optional(),
    finish: z.string().optional(),
    design: z.string().optional(),
    shape: z.string().optional(),
    hallmarkRef: z.string().optional(),
    lowStockAt: z.number().min(0).optional(),
    inStock: z.boolean().optional(),
    packLengthCm: z.number().min(0).optional(),
    packWidthCm: z.number().min(0).optional(),
    packHeightCm: z.number().min(0).optional(),
    convenienceFee: z.number().min(0).optional(),
    packagingFee: z.number().min(0).optional(),
    insuranceCost: z.number().min(0).optional(),
    shippingFee: z.number().min(0).optional(),
    insuranceCoveredByBilva: z.boolean().optional(),
    saleEnabled: z.boolean().optional(),
    discountPercent: z.number().min(0).max(100).optional(),
    saleStarts: z.coerce.date().nullable().optional(),
    saleEnds: z.coerce.date().nullable().optional(),
    saleMode: z.enum(BILVA_SALE_MODES).optional(),
    metalRatePerGram: z.number().min(0).optional(),
    gstPercent: z.number().min(0).optional(),
    photos: z.array(photoSchema).optional(),
    documents: z.array(documentSchema).optional(),
    showCertificateOnPage: z.boolean().optional(),
    publishTo: z.string().optional(),
    visibleInSearch: z.boolean().optional(),
    wizardStep: z.number().int().min(1).max(4).optional(),
  })
  .partial();

const productBody = z
  .object({
    sku: skuSchema.transform((s) => s.toUpperCase()),
    name: z.string().min(1),
    category: z.string().min(1),
    detailLine: z.string().optional(),
    metalLine: z.string().optional(),
    thumb: z.enum(BILVA_PRODUCT_THUMBS),
    stock: z.number().int().min(0),
    price: z.number().min(0),
    priceType: z.enum(BILVA_PRICE_TYPES),
    packWeight: z.number().min(0).optional(),
    box: z.string().optional(),
    hsn: z.string().optional(),
    documentation: z.enum(BILVA_DOCUMENTATION).optional(),
    status: z.enum(BILVA_PRODUCT_STATUS).optional(),
    purity: z.string().optional(),
    metalWeightG: z.number().min(0).optional(),
  })
  .merge(productWizardOptional)
  .strict();

crmRouter.post(
  "/products",
  validate({ body: productBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof productBody>;
    const exists = await BilvaProductModel.findOne({ sku: body.sku }).lean();
    if (exists) throw ApiError.conflict("SKU already exists");
    if (body.status === "Published") throw ApiError.badRequest("Publish through the product wizard.");
    const product = await BilvaProductModel.create({ ...body, categoryId: await resolveCategory(body.category) });
    res.status(201).json(serializeProduct(product.toObject() as LeanProduct));
  }),
);

crmRouter.patch(
  "/products/:sku",
  validate({ body: productBody.partial().omit({ sku: true }) }),
  asyncHandler(async (req, res) => {
    if (req.body.status === "Published") throw ApiError.badRequest("Publish through the product wizard.");
    if (req.body.category) req.body.categoryId = await resolveCategory(req.body.category);
    const product = await BilvaProductModel.findOneAndUpdate(
      { sku: String(req.params.sku), status: "Draft" },
      { $set: req.body },
      { new: true, runValidators: true },
    ).lean<LeanProduct | null>();
    if (!product) throw ApiError.notFound("Product not found");
    res.json(serializeProduct(product));
  }),
);

/* ─── Customers ─────────────────────────────────────────────────────────── */

crmRouter.get(
  "/customers",
  validate({
    query: z.object({
      q: z.string().optional(),
      page: z.coerce.number().int().min(1).optional().default(1),
      perPage: z.coerce.number().int().min(1).max(100).optional().default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as { q?: string; page: number; perPage: number };
    const filter: Record<string, unknown> = {};
    if (query.q) {
      const re = new RegExp(literal(query.q.trim()), "i");
      filter.$or = [{ name: re }, { phone: re }, { email: re }, { pub_id: re }];
    }
    const todayStart = startOfIstDay();
    const [total, newToday, items] = await Promise.all([
      BilvaCustomerModel.countDocuments(filter),
      BilvaCustomerModel.countDocuments({ createdAt: { $gte: todayStart } }),
      BilvaCustomerModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.perPage)
        .limit(query.perPage)
        .lean<LeanCustomer[]>(),
    ]);
    const pages = Math.max(1, Math.ceil(total / query.perPage));
    res.json({
      items: items.map((c) => ({
        id: c.pub_id,
        name: c.name,
        phone: c.phone,
        email: c.email ?? "",
        verified: !!c.verified,
      })),
      total,
      newToday,
      page: query.page,
      perPage: query.perPage,
      pages,
    });
  }),
);

crmRouter.get(
  "/customers/:id",
  asyncHandler(async (req, res) => {
    const customer = await BilvaCustomerModel.findOne({
      pub_id: String(req.params.id),
    }).lean<LeanCustomer | null>();
    if (!customer) throw ApiError.notFound("Customer not found");
    res.json({
      id: customer.pub_id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email ?? "",
      verified: !!customer.verified,
    });
  }),
);

crmRouter.post(
  "/customers",
  validate({
    body: z.object({
      name: z.string().min(1),
      phone: z.string().min(1),
      email: z.string().email().optional(),
      verified: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      name: string;
      phone: string;
      email?: string;
      verified?: boolean;
    };
    const customer = await BilvaCustomerModel.create(body);
    res.status(201).json({
      id: customer.pub_id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email ?? "",
      verified: !!customer.verified,
    });
  }),
);

crmRouter.patch(
  "/customers/:id",
  validate({
    body: z.object({
      name: z.string().min(1).optional(),
      phone: z.string().min(1).optional(),
      email: z.string().email().optional().nullable(),
      verified: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const customer = await BilvaCustomerModel.findOneAndUpdate(
      { pub_id: String(req.params.id) },
      { $set: req.body },
      { new: true },
    ).lean<LeanCustomer | null>();
    if (!customer) throw ApiError.notFound("Customer not found");
    res.json({
      id: customer.pub_id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email ?? "",
      verified: !!customer.verified,
    });
  }),
);

/* ─── Inventory / metal / certificates / categories / enquiries / settings */

const serializeInventoryItem = (p: LeanProduct) => ({
  sku: p.sku,
  name: p.name,
  category: p.category,
  stock: p.stock,
  status: p.stock <= (p.lowStockAt ?? 10) ? "Low stock" : "OK",
  thumb: p.thumb,
});

crmRouter.get(
  "/inventory",
  validate({
    query: z.object({
      lowStockOnly: z
        .union([z.literal("true"), z.literal("false"), z.boolean()])
        .optional()
        .transform((v) => v === true || v === "true"),
      page: z.coerce.number().int().min(1).optional().default(1),
      perPage: z.coerce.number().int().min(1).max(200).optional().default(25),
    }),
  }),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as {
      lowStockOnly?: boolean;
      page: number;
      perPage: number;
    };
    const filter = query.lowStockOnly ? lowStockFilter : {};
    const total = await BilvaProductModel.countDocuments(filter);
    const items = await BilvaProductModel.find(filter)
      .sort({ stock: 1, sku: 1 })
      .skip((query.page - 1) * query.perPage)
      .limit(query.perPage)
      .lean<LeanProduct[]>();
    res.json({
      items: items.map(serializeInventoryItem),
      total,
      page: query.page,
      perPage: query.perPage,
      pages: Math.max(1, Math.ceil(total / query.perPage)),
    });
  }),
);

const MAX_STOCK = 1_000_000;

const inventoryPatchBody = z
  .object({
    /** Set the exact on-hand quantity. */
    stock: z.number().int().min(0).max(MAX_STOCK).optional(),
    /** Add (positive) or remove (negative) units; applied atomically so orders can't be lost. */
    adjustBy: z.number().int().min(-MAX_STOCK).max(MAX_STOCK).optional(),
  })
  .refine((b) => (b.stock != null) !== (b.adjustBy != null), {
    message: "Send either stock or adjustBy",
  });

crmRouter.patch(
  "/inventory/:sku",
  validate({ body: inventoryPatchBody }),
  asyncHandler(async (req, res) => {
    const sku = String(req.params.sku);
    const body = req.body as z.infer<typeof inventoryPatchBody>;
    const removing = body.adjustBy != null && body.adjustBy < 0;

    const updated = await BilvaProductModel.findOneAndUpdate(
      // When removing units, only match if enough are on hand so stock never goes negative.
      { sku, ...(removing ? { stock: { $gte: -(body.adjustBy as number) } } : {}) },
      body.stock != null ? { $set: { stock: body.stock } } : { $inc: { stock: body.adjustBy as number } },
      { new: true },
    ).lean<LeanProduct>();

    if (!updated) {
      const exists = await BilvaProductModel.exists({ sku });
      if (!exists) throw ApiError.notFound("Product not found");
      throw ApiError.badRequest("Not enough stock to remove that many units");
    }
    notifyLandingRevalidate();
    res.json(serializeInventoryItem(updated));
  }),
);

crmRouter.get(
  "/metal-rates",
  asyncHandler(async (_req, res) => {
    await ratesForOrderPricing();
    const rates = await BilvaMetalRateModel.find({}).sort({ metal: 1, purity: 1 }).lean();
    res.json({
      items: rates.map((r) => ({
        id: r.pub_id,
        metal: r.metal,
        purity: r.purity,
        ratePerGram: r.ratePerGram,
        currency: r.currency,
        updatedBy: r.updatedBy ?? null,
        updatedAt: formatIstDateTime(r.updatedAt as Date),
      })),
    });
  }),
);

crmRouter.put(
  "/metal-rates",
  validate({
    body: z.object({
      metal: z.enum(BILVA_METALS),
      purity: z.string().min(1),
      ratePerGram: z.number().min(0),
      currency: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      metal: "Gold" | "Silver";
      purity: string;
      ratePerGram: number;
      currency?: string;
    };
    const rate = await BilvaMetalRateModel.findOneAndUpdate(
      { metal: body.metal, purity: body.purity },
      {
        $set: {
          ratePerGram: body.ratePerGram,
          currency: body.currency ?? "INR",
          updatedBy: req.user?.sub,
        },
        $setOnInsert: { metal: body.metal, purity: body.purity },
      },
      { upsert: true, new: true },
    ).lean();
    notifyLandingRevalidate();
    await enqueueOutbox({
      eventId: `rate:${rate!.metal}:${rate!.purity}:${rate!.updatedAt?.getTime() ?? Date.now()}`,
      kind: "metal-rate",
      aggregateId: `${rate!.metal}:${rate!.purity}`,
      payload: {
        metal: rate!.metal,
        purity: rate!.purity,
        ratePerGram: rate!.ratePerGram,
      },
    });
    res.json({
      id: rate!.pub_id,
      metal: rate!.metal,
      purity: rate!.purity,
      ratePerGram: rate!.ratePerGram,
      currency: rate!.currency,
      updatedBy: rate!.updatedBy ?? null,
      updatedAt: formatIstDateTime(rate!.updatedAt as Date),
    });
  }),
);

crmRouter.post(
  "/metal-rates/seed",
  asyncHandler(async (_req, res) => {
    const defaults = [
      { metal: "Gold" as const, purity: "24K (999)", ratePerGram: 12234 },
      { metal: "Gold" as const, purity: "22K (916)", ratePerGram: 11215 },
      { metal: "Silver" as const, purity: "999", ratePerGram: 123.4 },
    ];
    let created = 0;
    let skipped = 0;
    for (const rate of defaults) {
      const existing = await BilvaMetalRateModel.findOne({
        metal: rate.metal,
        purity: rate.purity,
      }).lean();
      if (existing) {
        skipped += 1;
        continue;
      }
      await BilvaMetalRateModel.create({
        ...rate,
        currency: "INR",
        updatedBy: "seed",
      });
      created += 1;
    }
    const rates = await BilvaMetalRateModel.find({}).sort({ metal: 1, purity: 1 }).lean();
    notifyLandingRevalidate();
    res.status(201).json({
      ok: true,
      created,
      skipped,
      items: rates.map((r) => ({
        id: r.pub_id,
        metal: r.metal,
        purity: r.purity,
        ratePerGram: r.ratePerGram,
        currency: r.currency,
        updatedBy: r.updatedBy ?? null,
        updatedAt: formatIstDateTime(r.updatedAt as Date),
      })),
    });
  }),
);

crmRouter.get(
  "/certificates",
  asyncHandler(async (_req, res) => {
    const items = await BilvaCertificateModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({
      items: items.map((c) => ({
        id: c.pub_id,
        productId: c.productId ? String(c.productId) : null,
        sku: c.sku ?? null,
        title: c.title,
        status: c.status,
        notes: c.notes ?? null,
        fileUrl: c.fileUrl ?? null,
      })),
    });
  }),
);

crmRouter.post(
  "/certificates",
  validate({
    body: z.object({
      productId: z.string().optional(),
      sku: z.string().optional(),
      title: z.string().min(1),
      status: z.enum(BILVA_CERTIFICATE_STATUSES).optional(),
      notes: z.string().optional(),
      fileUrl: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      productId?: string;
      sku?: string;
      title: string;
      status?: (typeof BILVA_CERTIFICATE_STATUSES)[number];
      notes?: string;
      fileUrl?: string;
    };
    let productObjectId;
    if (body.productId) {
      const product = await BilvaProductModel.findOne({
        $or: [{ pub_id: body.productId }, { sku: body.productId }],
      });
      productObjectId = product?._id;
    } else if (body.sku) {
      const product = await BilvaProductModel.findOne({ sku: body.sku });
      productObjectId = product?._id;
    }
    if ((body.productId || body.sku) && !productObjectId) throw ApiError.badRequest("Choose an existing product");
    if (
      body.fileUrl &&
      !(await FileModel.exists({ url: body.fileUrl, folder: "certificates", status: "uploaded", deletedAt: null }))
    )
      throw ApiError.badRequest("Use a certificate upload");
    if (body.status === "Approved" && !body.fileUrl) throw ApiError.badRequest("Upload a certificate first");
    if (body.status === "Approved")
      throw ApiError.badRequest("Create a pending certificate, then approve it after review.");
    const cert = await BilvaCertificateModel.create({
      productId: productObjectId,
      sku: body.sku,
      title: body.title,
      status: body.status ?? "Pending",
      notes: body.notes,
      fileUrl: body.fileUrl,
    });
    res.status(201).json({
      id: cert.pub_id,
      productId: cert.productId ? String(cert.productId) : null,
      sku: cert.sku ?? null,
      title: cert.title,
      status: cert.status,
      notes: cert.notes ?? null,
      fileUrl: cert.fileUrl ?? null,
    });
  }),
);

crmRouter.patch(
  "/certificates/:id",
  validate({
    body: z.object({
      title: z.string().min(1).optional(),
      status: z.enum(BILVA_CERTIFICATE_STATUSES).optional(),
      notes: z.string().optional().nullable(),
      fileUrl: z.string().optional().nullable(),
      sku: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const cert = await mongoose.connection.transaction(async () => {
      const current = await BilvaCertificateModel.findOne({ pub_id: req.params.id });
      if (!current) throw ApiError.notFound("Certificate not found");
      const oldUrl = current.fileUrl;
      current.set(req.body);
      if (
        current.status === "Approved" &&
        (!current.fileUrl ||
          !(await FileModel.exists({
            url: current.fileUrl,
            folder: "certificates",
            status: "uploaded",
            deletedAt: null,
          })))
      )
        throw ApiError.badRequest("Upload a certificate first");
      await current.save();
      if (current.productId && current.fileUrl) {
        const product = await BilvaProductModel.findById(current.productId);
        if (product) {
          const documents = product.documents
            .filter((d) => d.url !== oldUrl && d.url !== current.fileUrl)
            .map((d) => ({ name: d.name, url: d.url, status: d.status }));
          if (current.status !== "Rejected")
            documents.push({
              name: current.title,
              url: current.fileUrl,
              status: current.status === "Approved" ? "Verified" : "Pending",
            });
          product.set("documents", documents);
          product.documentation = documentationFromDocuments(documents);
          await product.save();
        }
      }
      return current;
    });
    notifyLandingRevalidate();
    res.json({
      id: cert.pub_id,
      productId: cert.productId ? String(cert.productId) : null,
      sku: cert.sku ?? null,
      title: cert.title,
      status: cert.status,
      notes: cert.notes ?? null,
      fileUrl: cert.fileUrl ?? null,
    });
  }),
);

function serializeCategory(c: {
  pub_id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  sortOrder: number;
  enabled?: boolean | null;
}) {
  return {
    id: c.pub_id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId || null,
    sortOrder: c.sortOrder,
    enabled: c.enabled !== false,
  };
}

async function assertCategoryParent(parentId: string | null | undefined, selfId?: string) {
  if (!parentId) return null;
  if (selfId && parentId === selfId) throw ApiError.badRequest("A category cannot be its own parent");
  const parent = await BilvaCategoryModel.findOne({ pub_id: parentId }).lean();
  if (!parent) throw ApiError.badRequest("Parent category not found");
  if (parent.parentId) throw ApiError.badRequest("Subcategories can only sit under a top-level category");
  return parent;
}

crmRouter.get(
  "/categories",
  validate({
    query: z.object({
      parentId: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const parentId = (req.query as { parentId?: string }).parentId;
    const filter: Record<string, unknown> = {};
    if (parentId === "root") filter.parentId = null;
    else if (parentId) filter.parentId = parentId;
    const items = await BilvaCategoryModel.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
    res.json({
      items: items.map(serializeCategory),
    });
  }),
);

crmRouter.post(
  "/categories",
  validate({
    body: z.object({
      name: z.string().min(1),
      slug: z.string().optional(),
      parentId: z.string().nullable().optional(),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      name: string;
      slug?: string;
      parentId?: string | null;
      sortOrder?: number;
      enabled?: boolean;
    };
    const parent = await assertCategoryParent(body.parentId);
    const baseSlug = body.slug || slugify(body.name);
    const cat = await BilvaCategoryModel.create({
      name: body.name,
      slug: parent ? `${parent.slug}-${baseSlug}` : baseSlug,
      parentId: parent ? parent.pub_id : null,
      sortOrder: body.sortOrder ?? 0,
      enabled: body.enabled ?? true,
    });
    notifyLandingRevalidate();
    res.status(201).json(serializeCategory(cat));
  }),
);

crmRouter.patch(
  "/categories/:id",
  validate({
    body: z.object({
      name: z.string().min(1).optional(),
      slug: z.string().optional(),
      parentId: z.string().nullable().optional(),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      name?: string;
      slug?: string;
      parentId?: string | null;
      sortOrder?: number;
      enabled?: boolean;
    };
    if (body.parentId !== undefined) {
      await assertCategoryParent(body.parentId, String(req.params.id));
      if (body.parentId && (await BilvaCategoryModel.exists({ parentId: req.params.id })))
        throw ApiError.badRequest("Move subcategories first.");
    }
    const $set: Record<string, unknown> = { ...body };
    if (body.parentId === "") $set.parentId = null;
    if (body.name && !body.slug) $set.slug = slugify(body.name);
    const cat = await mongoose.connection.transaction(async () => {
      const old = await BilvaCategoryModel.findOne({ pub_id: req.params.id });
      if (!old) throw ApiError.notFound("Category not found");
      const previous = old.name;
      old.set($set);
      await old.save();
      if (previous !== old.name) {
        await BilvaProductModel.updateMany(
          { $or: [{ categoryId: old.pub_id }, { category: previous }] },
          { $set: { categoryId: old.pub_id, category: old.name, productType: old.name } },
        );
      }
      return old;
    });
    notifyLandingRevalidate();
    res.json(serializeCategory(cat));
  }),
);

crmRouter.get(
  "/enquiries/:id/attachment",
  asyncHandler(async (req, res) => {
    const record = await BilvaEnquiryModel.findOne({ pub_id: req.params.id }).select("+attachment").lean();
    if (!record?.attachment) throw ApiError.notFound("Attachment missing");
    res.setHeader("Cache-Control", "private, no-store");
    res.attachment("enquiry-" + record.pub_id + "." + record.attachmentName?.split(".").pop());
    res.type("application/octet-stream").send(Buffer.from(record.attachment.buffer));
  }),
);
crmRouter.get(
  "/enquiries",
  asyncHandler(async (_req, res) => {
    const items = await BilvaEnquiryModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({
      items: items.map((e) => ({
        id: e.pub_id,
        companyName: e.companyName,
        attachmentName: e.attachmentName,
        contactName: e.contactName,
        email: e.email,
        phone: e.phone ?? null,
        message: e.message,
        status: e.status,
        createdAt: formatIstDateTime(e.createdAt as Date),
      })),
    });
  }),
);

crmRouter.post(
  "/enquiries",
  validate({
    body: z.object({
      companyName: z.string().min(1),
      contactName: z.string().min(1),
      email: z.string().email(),
      phone: z.string().optional(),
      message: z.string().min(1),
      status: z.enum(BILVA_ENQUIRY_STATUSES).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const enquiry = await BilvaEnquiryModel.create(req.body);
    res.status(201).json({
      id: enquiry.pub_id,
      companyName: enquiry.companyName,
      contactName: enquiry.contactName,
      email: enquiry.email,
      phone: enquiry.phone ?? null,
      message: enquiry.message,
      status: enquiry.status,
      createdAt: formatIstDateTime(enquiry.createdAt),
    });
  }),
);

crmRouter.patch(
  "/enquiries/:id",
  validate({
    body: z.object({
      companyName: z.string().min(1).optional(),
      contactName: z.string().min(1).optional(),
      email: z.string().email().optional(),
      phone: z.string().optional().nullable(),
      message: z.string().min(1).optional(),
      status: z.enum(BILVA_ENQUIRY_STATUSES).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const enquiry = await BilvaEnquiryModel.findOneAndUpdate(
      { pub_id: String(req.params.id) },
      { $set: req.body },
      { new: true },
    ).lean();
    if (!enquiry) throw ApiError.notFound("Enquiry not found");
    res.json({
      id: enquiry.pub_id,
      companyName: enquiry.companyName,
      contactName: enquiry.contactName,
      email: enquiry.email,
      phone: enquiry.phone ?? null,
      message: enquiry.message,
      status: enquiry.status,
      createdAt: formatIstDateTime(enquiry.createdAt as Date),
    });
  }),
);

crmRouter.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const settings = await getOrCreateBilvaSettings();
    res.json(serializeBilvaSettings(settings));
  }),
);

const settingsBody = z
  .object({
    name: z.string().trim().min(1).max(80),
    currency: z.string().trim().min(1).max(12),
    timezone: z.string().trim().min(1).max(64),
    deliveryByPartner: z.boolean(),
    deliveryPartnerName: z.string().trim().max(80).default(""),
    deliveryWebhookSecret: z.string().trim().max(120).default(""),
    deliveryStatusUrl: z.string().trim().max(300).default(""),
  })
  .superRefine((body, ctx) => {
    if (body.deliveryByPartner && !body.deliveryPartnerName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deliveryPartnerName"],
        message: "Enter the delivery partner name.",
      });
    }
    if (body.deliveryStatusUrl) {
      try {
        const url = new URL(body.deliveryStatusUrl);
        if (url.protocol !== "https:") throw new Error("bad protocol");
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["deliveryStatusUrl"],
          message: "Status URL must start with http or https.",
        });
      }
    }
  });

crmRouter.put(
  "/settings",
  requireRole("admin"),
  validate({ body: settingsBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof settingsBody>;
    if (body.deliveryStatusUrl && new URL(body.deliveryStatusUrl).origin !== process.env.DELIVERY_PARTNER_ORIGIN)
      throw ApiError.badRequest("Configure DELIVERY_PARTNER_ORIGIN for this partner first");
    const previous = await getOrCreateBilvaSettings();
    const deliveryWebhookSecret = body.deliveryWebhookSecret || previous.deliveryWebhookSecret || "";
    const settings = await BilvaSettingsModel.findOneAndUpdate(
      { key: "workspace" },
      {
        $set: {
          name: body.name,
          currency: body.currency,
          timezone: body.timezone,
          deliveryByPartner: Boolean(body.deliveryByPartner && (body.deliveryStatusUrl || deliveryWebhookSecret)),
          deliveryPartnerName: body.deliveryPartnerName,
          deliveryWebhookSecret,
          deliveryStatusUrl: body.deliveryStatusUrl,
        },
        $setOnInsert: { key: "workspace" },
      },
      { upsert: true, new: true },
    ).lean();
    res.json(serializeBilvaSettings(settings!));
  }),
);

/* ─── Seed demo ─────────────────────────────────────────────────────────── */

crmRouter.post(
  "/seed-demo",
  requireRole("admin"),
  (_req, _res, next) =>
    next(process.env.NODE_ENV === "production" ? ApiError.forbidden("Demo seeding is disabled") : undefined),
  asyncHandler(async (_req, res) => {
    const categories = [
      { name: "Coins", slug: "coins", sortOrder: 1 },
      { name: "Bars", slug: "bars", sortOrder: 2 },
      { name: "Spiritual", slug: "spiritual", sortOrder: 3 },
      { name: "Gemstones", slug: "gemstones", sortOrder: 4 },
      { name: "Gifting", slug: "gifting", sortOrder: 5 },
    ];
    for (const cat of categories) {
      await BilvaCategoryModel.updateOne({ slug: cat.slug }, { $setOnInsert: cat }, { upsert: true });
    }
    const coins = await BilvaCategoryModel.findOne({ slug: "coins" }).lean();
    if (coins) {
      const subcategories = [
        { name: "Gold coins", slug: "coins-gold-coins", sortOrder: 1 },
        { name: "Silver coins", slug: "coins-silver-coins", sortOrder: 2 },
      ];
      for (const sub of subcategories) {
        await BilvaCategoryModel.updateOne(
          { slug: sub.slug },
          { $setOnInsert: { ...sub, parentId: coins.pub_id } },
          { upsert: true },
        );
      }
    }

    const products = [
      {
        sku: "BLW-GC-005",
        metal: "Gold" as const,
        name: "Lakshmi Gold Coin 5g",
        category: "Coins",
        detailLine: "Gold · 24K 999",
        metalLine: "Metal wt: 5g",
        thumb: "gcoin" as const,
        stock: 24,
        price: 122340,
        priceType: "Live-rate" as const,
        packWeight: 85,
        box: "12 × 10 × 3 cm",
        hsn: "7118",
        documentation: "Ready" as const,
        status: "Published" as const,
        purity: "24K (999)",
        metalWeightG: 5,
      },
      {
        sku: "BLW-SB-100",
        metal: "Silver" as const,
        name: "Silver Bar 100g",
        category: "Bars",
        detailLine: "Silver · 999",
        metalLine: "Metal wt: 100g",
        thumb: "sbar" as const,
        stock: 18,
        price: 12340,
        priceType: "Live-rate" as const,
        packWeight: 230,
        box: "15 × 8 × 4 cm",
        hsn: "7106",
        documentation: "Ready" as const,
        status: "Published" as const,
        purity: "999",
        metalWeightG: 100,
      },
      {
        sku: "BLW-RD-005",
        name: "5 Mukhi Rudraksha",
        category: "Spiritual",
        detailLine: "Rudraksha",
        metalLine: "(5 Mukhi)",
        thumb: "rud" as const,
        stock: 16,
        price: 1899,
        priceType: "Fixed" as const,
        packWeight: 20,
        box: "8 × 6 × 3 cm",
        hsn: "0602",
        documentation: "Ready" as const,
        status: "Published" as const,
      },
      {
        sku: "BLW-RB-032",
        name: "Ruby Loose Gemstone 3.2ct",
        category: "Gemstones",
        detailLine: "Ruby",
        metalLine: "Metal wt: 3.2 ct",
        thumb: "gem" as const,
        stock: 11,
        price: 76800,
        priceType: "Fixed" as const,
        packWeight: 12,
        box: "—",
        hsn: "7103",
        documentation: "Needs certificate" as const,
        status: "Draft" as const,
      },
      {
        sku: "BLW-GB-010",
        metal: "Gold" as const,
        name: "Gold Bar 10g",
        category: "Bars",
        detailLine: "Gold · 24K 999",
        metalLine: "Metal wt: 10g",
        thumb: "gbar" as const,
        stock: 36,
        price: 123450,
        priceType: "Live-rate" as const,
        packWeight: 105,
        box: "14 × 9 × 3 cm",
        hsn: "7108",
        documentation: "Ready" as const,
        status: "Published" as const,
        purity: "24K (999)",
        metalWeightG: 10,
      },
      {
        sku: "BLW-GFT-001",
        name: "Gift Box (Assorted)",
        category: "Gifting",
        detailLine: "Assorted items",
        metalLine: "(Non-metal)",
        thumb: "gift" as const,
        stock: 20,
        price: 4990,
        priceType: "Fixed" as const,
        packWeight: 320,
        box: "20 × 15 × 7 cm",
        hsn: "Missing",
        documentation: "Ready" as const,
        status: "Draft" as const,
      },
      {
        sku: "BLW-SC-020",
        metal: "Silver" as const,
        name: "Silver Blessing Coin 20g",
        category: "Coins",
        detailLine: "Silver · 999",
        metalLine: "Metal wt: 20g",
        thumb: "scoin" as const,
        stock: 40,
        price: 5940,
        priceType: "Live-rate" as const,
        packWeight: 65,
        box: "10 × 8 × 3 cm",
        hsn: "7118",
        documentation: "Ready" as const,
        status: "Published" as const,
        purity: "999",
        metalWeightG: 20,
      },
    ];

    for (const product of products) {
      await BilvaProductModel.updateOne({ sku: product.sku }, { $setOnInsert: product }, { upsert: true });
    }

    await ensureLandingStorefrontProducts();
    const metalRates = [
      { metal: "Gold" as const, purity: "24K (999)", ratePerGram: 12234 },
      { metal: "Gold" as const, purity: "22K (916)", ratePerGram: 11215 },
      { metal: "Silver" as const, purity: "999", ratePerGram: 123.4 },
    ];
    for (const rate of metalRates) {
      await BilvaMetalRateModel.updateOne(
        { metal: rate.metal, purity: rate.purity },
        {
          $setOnInsert: { ...rate, currency: "INR", updatedBy: "seed" },
        },
        { upsert: true },
      );
    }
    notifyLandingRevalidate();

    const customersSeed = [
      {
        key: "rohan",
        name: "Rohan Mehta",
        phone: "+91 98201 45678",
        email: "rohan.mehta@demo.com",
        verified: true,
      },
      {
        key: "anita",
        name: "Anita Desai",
        phone: "+91 98765 43210",
        email: "anita.desai@demo.com",
        verified: true,
      },
      {
        key: "vikram",
        name: "Vikram Iyer",
        phone: "+91 98920 11223",
        email: "vikram.iyer@demo.com",
        verified: true,
      },
      {
        key: "neha",
        name: "Neha Kulkarni",
        phone: "+91 98112 33445",
        email: "neha.kulkarni@demo.com",
        verified: true,
      },
      {
        key: "suresh",
        name: "Suresh Gowda",
        phone: "+91 99660 77889",
        email: "suresh.gowda@demo.com",
        verified: false,
      },
      {
        key: "meera",
        name: "Meera Shah",
        phone: "+91 98234 55667",
        email: "meera.shah@demo.com",
        verified: true,
      },
      {
        key: "arun",
        name: "Arun Prakash",
        phone: "+91 98807 66554",
        email: "arun.prakash@demo.com",
        verified: true,
      },
    ];

    const customerMap = new Map<string, { _id: unknown; pub_id: string; name: string }>();
    for (const c of customersSeed) {
      const existing = await BilvaCustomerModel.findOne({ email: c.email });
      if (existing) {
        customerMap.set(c.key, existing);
      } else {
        const created = await BilvaCustomerModel.create({
          name: c.name,
          phone: c.phone,
          email: c.email,
          verified: c.verified,
        });
        customerMap.set(c.key, created);
      }
    }

    const productBySku = new Map(
      (await BilvaProductModel.find({ sku: { $in: products.map((p) => p.sku) } })).map((p) => [p.sku, p]),
    );

    type SeedOrder = {
      orderId: string;
      customerKey: string;
      channel: (typeof BILVA_ORDER_CHANNELS)[number];
      paymentStatus: (typeof BILVA_PAYMENT_STATUSES)[number];
      fulfilmentStatus: (typeof BILVA_FULFILMENT_STATUSES)[number];
      sku: string;
      qty: number;
      daysAgo: number;
      address: string;
      lines: string[];
      pin: string;
    };

    const seedOrders: SeedOrder[] = [
      {
        orderId: "BLW102436",
        customerKey: "rohan",
        channel: "Website",
        paymentStatus: "Paid",
        fulfilmentStatus: "Packing",
        sku: "BLW-GC-005",
        qty: 1,
        daysAgo: 0,
        address: "A-402, Lakeview Apartments, Bandra West, Mumbai, Maharashtra – 400050",
        lines: ["A-402, Lakeview Apartments,", "Bandra West,", "Mumbai, Maharashtra – 400050"],
        pin: "400050",
      },
      {
        orderId: "BLW102435",
        customerKey: "anita",
        channel: "Store",
        paymentStatus: "Paid",
        fulfilmentStatus: "Packing",
        sku: "BLW-SB-100",
        qty: 1,
        daysAgo: 0,
        address: "12 MG Road, Bengaluru, Karnataka – 560001",
        lines: ["12 MG Road,", "Bengaluru, Karnataka – 560001"],
        pin: "560001",
      },
      {
        orderId: "BLW102434",
        customerKey: "vikram",
        channel: "WhatsApp",
        paymentStatus: "Paid",
        fulfilmentStatus: "Packing",
        sku: "BLW-RD-005",
        qty: 1,
        daysAgo: 1,
        address: "88 Anna Salai, Chennai, Tamil Nadu – 600002",
        lines: ["88 Anna Salai,", "Chennai, Tamil Nadu – 600002"],
        pin: "600002",
      },
      {
        orderId: "BLW102433",
        customerKey: "neha",
        channel: "Website",
        paymentStatus: "Paid",
        fulfilmentStatus: "Delivered",
        sku: "BLW-RB-032",
        qty: 1,
        daysAgo: 1,
        address: "5 Baner Road, Pune, Maharashtra – 411045",
        lines: ["5 Baner Road,", "Pune, Maharashtra – 411045"],
        pin: "411045",
      },
      {
        orderId: "BLW102432",
        customerKey: "suresh",
        channel: "Corporate",
        paymentStatus: "Paid",
        fulfilmentStatus: "Shipped",
        sku: "BLW-GB-010",
        qty: 1,
        daysAgo: 3,
        address: "Corporate Park, Whitefield, Bengaluru – 560066",
        lines: ["Corporate Park, Whitefield,", "Bengaluru – 560066"],
        pin: "560066",
      },
      {
        orderId: "BLW102431",
        customerKey: "meera",
        channel: "WhatsApp",
        paymentStatus: "Failed",
        fulfilmentStatus: "New",
        sku: "BLW-GFT-001",
        qty: 1,
        daysAgo: 4,
        address: "21 Satellite, Ahmedabad, Gujarat – 380015",
        lines: ["21 Satellite,", "Ahmedabad, Gujarat – 380015"],
        pin: "380015",
      },
      {
        orderId: "BLW102430",
        customerKey: "arun",
        channel: "Store",
        paymentStatus: "Paid",
        fulfilmentStatus: "Packing",
        sku: "BLW-SC-020",
        qty: 1,
        daysAgo: 6,
        address: "9 Residency Road, Hyderabad, Telangana – 500001",
        lines: ["9 Residency Road,", "Hyderabad, Telangana – 500001"],
        pin: "500001",
      },
    ];

    let ordersCreated = 0;
    for (const seed of seedOrders) {
      const exists = await BilvaOrderModel.findOne({ orderId: seed.orderId }).lean();
      if (exists) continue;
      const customer = customerMap.get(seed.customerKey);
      const product = productBySku.get(seed.sku);
      if (!customer || !product) continue;

      const packaging = 150;
      const insurance = 0;
      const lineTotal = product.price * seed.qty;
      const totalAmount = lineTotal + packaging + insurance;
      const createdAt = addDays(new Date(), -seed.daysAgo);

      const order = await BilvaOrderModel.create({
        orderId: seed.orderId,
        customerId: customer._id,
        channel: seed.channel,
        paymentStatus: seed.paymentStatus,
        fulfilmentStatus: seed.fulfilmentStatus,
        totalAmount,
        packaging,
        insurance,
        shippingAddress: seed.address,
        shippingAddressLines: seed.lines,
        pin: seed.pin,
        deliveryNotes: "Deliver during business hours\n(10:00 AM – 6:00 PM).",
        paymentTransactionRef: seed.paymentStatus === "Paid" ? `DEMO-TXN-${seed.orderId.slice(-6)}` : undefined,
        metalLock:
          product.thumb === "gcoin" || product.thumb === "gbar"
            ? {
                metal: "Gold",
                purity: "24K (999)",
                rateLockedAt: "₹12,234 per g",
                lockedOn: formatIstDateTime(createdAt),
              }
            : undefined,
        staffNote: {
          body: `DEMO: Order ${seed.orderId} for ${customer.name}.`,
          by: "Admin",
          at: formatIstDateTime(createdAt),
        },
      });
      await BilvaOrderModel.updateOne({ _id: order._id }, { $set: { createdAt, updatedAt: createdAt } });

      await BilvaOrderItemModel.create({
        orderId: order._id,
        sku: product.sku,
        name: product.name,
        subtitle: product.metalLine,
        purity: product.purity || "",
        weight: product.metalWeightG != null ? `${product.metalWeightG} g` : product.metalLine,
        qty: seed.qty,
        unitPrice: product.price,
        lineTotal,
      });

      await BilvaOrderHistoryModel.create([
        {
          orderId: order._id,
          title: "Order placed",
          detail: `Order ${seed.orderId} created by customer.`,
          at: createdAt,
          kind: "customer",
        },
        {
          orderId: order._id,
          title: seed.paymentStatus === "Paid" ? "Payment verified" : "Payment pending",
          detail:
            seed.paymentStatus === "Paid"
              ? `Payment of ${formatInr(totalAmount)} received and confirmed.`
              : "Payment has not been confirmed yet.",
          at: addDays(createdAt, 0),
          kind: "staff",
          createdBy: "seed",
        },
        {
          orderId: order._id,
          title: seed.fulfilmentStatus,
          detail: `Order marked as ${seed.fulfilmentStatus.toLowerCase()}.`,
          at: createdAt,
          kind: "staff",
          createdBy: "seed",
        },
      ]);
      ordersCreated += 1;
    }

    const pendingCert = await BilvaCertificateModel.findOne({ sku: "BLW-RB-032" });
    if (!pendingCert) {
      const ruby = productBySku.get("BLW-RB-032");
      await BilvaCertificateModel.create({
        productId: ruby?._id,
        sku: "BLW-RB-032",
        title: "Ruby authenticity certificate",
        status: "Pending",
        notes: "Awaiting lab verification",
      });
    }

    res.json({
      ok: true,
      seeded: {
        categories: categories.length,
        products: products.length,
        metalRates: metalRates.length,
        customers: customersSeed.length,
        ordersCreated,
      },
    });
  }),
);

const offerBody = z.object({
  code: z.string().trim().min(2).max(40),
  title: z.string().trim().min(1).max(120),
  detail: z.string().trim().max(240).optional(),
  discountType: z.enum(BILVA_OFFER_TYPES),
  discountValue: z.number().positive(),
  minSubtotal: z.number().min(0).default(0),
  active: z.boolean().default(true),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
});
const offerPatch = offerBody.partial().extend({
  minSubtotal: z.number().min(0).optional(),
  active: z.boolean().optional(),
});

function offerJson(offer: {
  pub_id: string;
  code: string;
  title: string;
  detail?: string | null;
  discountType: string;
  discountValue: number;
  minSubtotal?: number | null;
  active: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
}) {
  return {
    id: offer.pub_id,
    code: offer.code,
    title: offer.title,
    detail: offer.detail || "",
    discountType: offer.discountType,
    discountValue: offer.discountValue,
    minSubtotal: offer.minSubtotal || 0,
    active: offer.active,
    startsAt: offer.startsAt ? offer.startsAt.toISOString() : null,
    endsAt: offer.endsAt ? offer.endsAt.toISOString() : null,
  };
}

crmRouter.get(
  "/offers",
  asyncHandler(async (_req, res) => {
    const items = await BilvaOfferModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({ items: items.map(offerJson) });
  }),
);

crmRouter.post(
  "/offers",
  validate({ body: offerBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof offerBody>;
    const offer = await BilvaOfferModel.create({
      ...body,
      code: body.code.toUpperCase(),
      startsAt: body.startsAt ? new Date(body.startsAt) : undefined,
      endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
    });
    res.status(201).json(offerJson(offer));
  }),
);

crmRouter.patch(
  "/offers/:id",
  validate({ body: offerPatch }),
  asyncHandler(async (req, res) => {
    const body = req.body as Partial<z.infer<typeof offerBody>>;
    const offer = await BilvaOfferModel.findOneAndUpdate(
      { pub_id: String(req.params.id) },
      {
        $set: {
          ...body,
          ...(body.code ? { code: body.code.toUpperCase() } : {}),
          ...(body.startsAt !== undefined ? { startsAt: body.startsAt ? new Date(body.startsAt) : null } : {}),
          ...(body.endsAt !== undefined ? { endsAt: body.endsAt ? new Date(body.endsAt) : null } : {}),
        },
      },
      { new: true },
    ).lean();
    if (!offer) throw ApiError.notFound("Offer not found");
    res.json(offerJson(offer));
  }),
);

crmRouter.get(
  "/invoices",
  asyncHandler(async (_req, res) => {
    const items = await BilvaInvoiceModel.find({}).sort({ issuedAt: -1 }).limit(200).lean();
    res.json({
      items: items.map((invoice) => ({
        id: invoice.pub_id,
        invoiceNumber: invoice.invoiceNumber,
        orderId: invoice.orderId,
        customerName: invoice.customerName,
        taxableValue: formatInr(invoice.taxableValue),
        gstAmount: formatInr(invoice.gstAmount),
        cgst: formatInr(invoice.cgst),
        sgst: formatInr(invoice.sgst),
        total: formatInr(invoice.total),
        status: invoice.status,
        issuedAt: formatIstDateTime(invoice.issuedAt),
      })),
    });
  }),
);

crmRouter.get(
  "/support",
  asyncHandler(async (_req, res) => {
    const items = await BilvaSupportModel.find({}).sort({ createdAt: -1 }).limit(200).lean();
    res.json({
      items: items.map((ticket) => ({
        id: ticket.pub_id,
        name: ticket.name,
        email: ticket.email,
        phone: ticket.phone,
        orderId: ticket.orderId || "",
        issueType: ticket.issueType,
        message: ticket.message,
        status: ticket.status,
        createdAt: formatIstDateTime(ticket.createdAt as Date),
      })),
    });
  }),
);

crmRouter.patch(
  "/support/:id",
  validate({ body: z.object({ status: z.enum(BILVA_SUPPORT_STATUSES) }) }),
  asyncHandler(async (req, res) => {
    const ticket = await BilvaSupportModel.findOneAndUpdate(
      { pub_id: String(req.params.id) },
      { $set: { status: req.body.status } },
      { new: true },
    ).lean();
    if (!ticket) throw ApiError.notFound("Support request not found");
    res.json({ id: ticket.pub_id, status: ticket.status });
  }),
);
