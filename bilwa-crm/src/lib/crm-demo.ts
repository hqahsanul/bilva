/**
 * In-memory CRM fixtures for static demos (no API).
 * Activated when NEXT_PUBLIC_CRM_DEMO_MODE=true.
 */
import {
  ACTION_ITEMS,
  CHART_DAYS,
  FULFILLMENT,
  INVENTORY_WATCH,
  KPI_CARDS,
  RECENT_ORDERS,
} from "@/components/dashboard/dashboard-data";
import { getOrderDetail, type OrderDetail } from "@/components/dashboard/order-detail-data";
import { ORDERS, ORDER_STATS, type OrderRow } from "@/components/dashboard/orders-data";
import { PRODUCTS, PRODUCT_STATS, type ProductRow } from "@/components/dashboard/products-data";
import type { WizardProduct, PricingBreakdown } from "@/components/dashboard/add-product/types";
import type {
  CatalogFilterGroup,
  CrmCategory,
  CrmCertificate,
  CrmCustomer,
  CrmEnquiry,
  CrmInventoryItem,
  CrmMetalRate,
  CrmSettings,
  DashboardOverview,
  LandingSection,
  MediaItem,
  MediaListResponse,
  PagedOrders,
  PagedProducts,
} from "@/lib/crm-api"; // type-only — no runtime cycle
import { DEMO_CATALOG_FILTERS } from "@/lib/crm-demo-catalog-filters";
import {
  DEMO_LANDING_PAGES,
  DEMO_LANDING_SECTIONS,
  DEMO_LANDING_TYPES,
} from "@/lib/crm-demo-landing-content";

function clone<T>(value: T): T {
  return structuredClone(value);
}

function paginate<T>(items: T[], page = 1, perPage = 20) {
  const p = Math.max(1, page);
  const size = Math.max(1, perPage);
  const start = (p - 1) * size;
  const slice = items.slice(start, start + size);
  return {
    items: slice,
    total: items.length,
    page: p,
    perPage: size,
    pages: Math.max(1, Math.ceil(items.length / size)),
  };
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

let orders = clone(ORDERS);
let products = clone(PRODUCTS);
let customers: CrmCustomer[] = [
  { id: "cus_rohan", name: "Rohan Mehta", phone: "+91 98201 45678", email: "rohan.mehta@demo.com", verified: true },
  { id: "cus_anita", name: "Anita Desai", phone: "+91 98765 43210", email: "anita.desai@demo.com", verified: true },
  { id: "cus_vikram", name: "Vikram Iyer", phone: "+91 98920 11223", email: "vikram.iyer@demo.com", verified: false },
  { id: "cus_neha", name: "Neha Kulkarni", phone: "+91 98112 33445", email: "neha.k@demo.com", verified: true },
  { id: "cus_suresh", name: "Suresh Gowda", phone: "+91 99660 77889", email: "suresh.g@demo.com", verified: true },
  { id: "cus_meera", name: "Meera Shah", phone: "+91 99001 22334", email: "meera.shah@demo.com", verified: true },
  { id: "cus_arjun", name: "Arjun Patel", phone: "+91 99887 66554", email: "arjun.p@demo.com", verified: false },
  { id: "cus_priya", name: "Priya Nair", phone: "+91 91234 56780", email: "priya.nair@demo.com", verified: true },
];

let categories: CrmCategory[] = [
  { id: "cat_gold", name: "Gold", slug: "gold", parentId: null, sortOrder: 1, enabled: true },
  { id: "cat_gold_coin", name: "Gold Coins", slug: "gold-coins", parentId: "cat_gold", sortOrder: 1, enabled: true },
  { id: "cat_gold_bar", name: "Gold Bars", slug: "gold-bars", parentId: "cat_gold", sortOrder: 2, enabled: true },
  { id: "cat_silver", name: "Silver", slug: "silver", parentId: null, sortOrder: 2, enabled: true },
  { id: "cat_rudraksh", name: "Rudraksh", slug: "rudraksh", parentId: null, sortOrder: 3, enabled: true },
  { id: "cat_gems", name: "Gemstones", slug: "gemstones", parentId: null, sortOrder: 4, enabled: true },
  { id: "cat_gifting", name: "Gifting", slug: "gifting", parentId: null, sortOrder: 5, enabled: true },
];

let certificates: CrmCertificate[] = [
  { id: "cert_1", sku: "BLW-GC-001", title: "BIS Hallmark — Gold Coin 5g", status: "Approved", notes: "Verified" },
  { id: "cert_2", sku: "BLW-RB-032", title: "Gem report — Ruby 3.2ct", status: "Pending", notes: "Awaiting lab copy" },
  { id: "cert_3", sku: "BLW-SB-100", title: "Purity assay — Silver Bar 100g", status: "Approved" },
  { id: "cert_4", sku: "BLW-RD-5M", title: "Rudraksha authenticity", status: "Pending" },
];

let metalRates: CrmMetalRate[] = [
  { id: "rate_g24", metal: "Gold", purity: "24K (999)", ratePerGram: 7250, currency: "INR", updatedBy: "Demo Admin", updatedAt: "2026-04-04T18:12:00.000Z" },
  { id: "rate_g22", metal: "Gold", purity: "22K (916)", ratePerGram: 6640, currency: "INR", updatedBy: "Demo Admin", updatedAt: "2026-04-04T18:12:00.000Z" },
  { id: "rate_s999", metal: "Silver", purity: "999", ratePerGram: 98.5, currency: "INR", updatedBy: "Demo Admin", updatedAt: "2026-04-04T18:12:00.000Z" },
];

let enquiries: CrmEnquiry[] = [
  { id: "enq_1", companyName: "Horizon Retail Pvt Ltd", contactName: "Karan Joshi", email: "karan@horizon.demo", phone: "+91 90000 11111", message: "Need 200 gold coins for Diwali gifting.", status: "New", createdAt: "2026-04-01T10:00:00.000Z" },
  { id: "enq_2", companyName: "Nova Bank", contactName: "Sneha Rao", email: "sneha@novabank.demo", phone: "+91 90000 22222", message: "Corporate silver bar sets with engraving.", status: "In progress", createdAt: "2026-03-28T09:30:00.000Z" },
  { id: "enq_3", companyName: "Lotus Events", contactName: "Imran Ali", email: "imran@lotus.demo", message: "Wedding favour pack — mixed gold & rudraksh.", status: "Closed", createdAt: "2026-03-20T14:00:00.000Z" },
];

let settings: CrmSettings = {
  name: "Sri Bilva Jewels",
  currency: "INR",
  timezone: "Asia/Kolkata",
  deliveryByPartner: false,
  deliveryPartnerName: "",
  deliveryWebhookSecret: "",
  deliveryStatusUrl: "",
};

let filterGroups: CatalogFilterGroup[] = clone(DEMO_CATALOG_FILTERS);

let landingSections: LandingSection[] = clone(DEMO_LANDING_SECTIONS);

const drafts = new Map<string, WizardProduct>();
let draftSeq = 1;
let skuSeq = 120;

function inventoryFromProducts(): CrmInventoryItem[] {
  return products.map((p) => ({
    sku: p.sku,
    name: p.name,
    category: p.category,
    stock: p.stock,
    status: p.stock <= 10 ? "Low stock" : "OK",
    thumb: p.thumb,
  }));
}

function emptyWizard(partial: Partial<WizardProduct> & Pick<WizardProduct, "id" | "sku" | "name" | "metal" | "productType">): WizardProduct {
  return {
    id: partial.id,
    sku: partial.sku,
    name: partial.name,
    metal: partial.metal,
    productType: partial.productType,
    collection: partial.collection ?? null,
    shortDescription: partial.shortDescription ?? "",
    tags: partial.tags ?? [],
    featuredOnStorefront: partial.featuredOnStorefront ?? false,
    category: partial.productType,
    detailLine: partial.detailLine ?? "",
    metalLine: partial.metalLine ?? `${partial.metal} · 24K (999)`,
    thumb: partial.thumb ?? "gcoin",
    purity: partial.purity ?? "24K (999)",
    metalWeightG: partial.metalWeightG ?? 1,
    finish: partial.finish ?? null,
    design: partial.design ?? null,
    shape: partial.shape ?? null,
    hallmarkRef: partial.hallmarkRef ?? null,
    stock: partial.stock ?? 25,
    lowStockAt: partial.lowStockAt ?? 5,
    inStock: partial.inStock ?? true,
    packWeight: partial.packWeight ?? 40,
    packLengthCm: partial.packLengthCm ?? 8,
    packWidthCm: partial.packWidthCm ?? 8,
    packHeightCm: partial.packHeightCm ?? 2,
    box: partial.box ?? "Standard",
    convenienceFee: partial.convenienceFee ?? 150,
    packagingFee: partial.packagingFee ?? 50,
    insuranceCost: partial.insuranceCost ?? 0,
    insuranceCoveredByBilwa: partial.insuranceCoveredByBilwa ?? true,
    shippingFee: partial.shippingFee ?? 0,
    saleEnabled: partial.saleEnabled ?? false,
    discountPercent: partial.discountPercent ?? 0,
    saleStarts: partial.saleStarts ?? null,
    saleEnds: partial.saleEnds ?? null,
    saleMode: partial.saleMode ?? "immediate",
    metalRatePerGram: partial.metalRatePerGram ?? 7250,
    gstPercent: partial.gstPercent ?? 3,
    price: partial.price ?? 0,
    priceType: partial.priceType ?? "Live-rate",
    photos: partial.photos ?? [],
    documents: partial.documents ?? [],
    showCertificateOnPage: partial.showCertificateOnPage ?? true,
    publishTo: partial.publishTo ?? "storefront",
    visibleInSearch: partial.visibleInSearch ?? true,
    documentation: partial.documentation ?? "Needs certificate",
    status: partial.status ?? "Draft",
    wizardStep: partial.wizardStep ?? 1,
    pricing: partial.pricing ?? null,
    readiness: partial.readiness ?? {
      basics: true,
      details: false,
      pricing: false,
      photos: false,
      certificatesWarning: false,
    },
  };
}

export async function demoGetDashboardOverview(): Promise<DashboardOverview> {
  return {
    kpis: clone(KPI_CARDS),
    chart: clone(CHART_DAYS),
    actionItems: clone(ACTION_ITEMS).map((a) => ({
      ...a,
      href: a.href === "#" ? "/orders" : a.href,
    })),
    recentOrders: clone(RECENT_ORDERS),
    fulfillment: clone(FULFILLMENT),
    inventoryWatch: clone(INVENTORY_WATCH),
    customers: { total: customers.length, newToday: 2 },
  };
}

export async function demoListOrders(params: {
  q?: string;
  fulfilment?: string;
  payment?: string;
  category?: string;
  channel?: string;
  page?: number;
  perPage?: number;
} = {}): Promise<PagedOrders> {
  let items = [...orders];
  const q = params.q?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.item.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q),
    );
  }
  if (params.fulfilment && params.fulfilment !== "all") {
    items = items.filter((o) => o.fulfilment.toLowerCase() === params.fulfilment!.toLowerCase());
  }
  if (params.payment && params.payment !== "all") {
    items = items.filter((o) => o.payment.toLowerCase() === params.payment!.toLowerCase());
  }
  if (params.category && params.category !== "all") {
    items = items.filter((o) => o.filterCategory.toLowerCase().includes(params.category!.toLowerCase()));
  }
  if (params.channel && params.channel !== "all") {
    items = items.filter((o) => o.channel.toLowerCase() === params.channel!.toLowerCase());
  }
  const page = paginate(items, params.page, params.perPage ?? 20);
  return { ...page, stats: clone(ORDER_STATS) };
}

export async function demoGetOrder(orderId: string): Promise<OrderDetail> {
  const detail = getOrderDetail(orderId);
  if (!detail) throw new Error("Order not found");
  const live = orders.find((o) => o.id === orderId);
  if (live) {
    return {
      ...detail,
      fulfilmentLabel: live.fulfilment,
      paymentLabel: live.payment,
    };
  }
  return detail;
}

export async function demoCreateOrder(body: {
  customerId?: string;
  customer?: { name: string; phone: string; email?: string; verified?: boolean };
  items: Array<{ sku: string; qty: number }>;
  channel?: string;
  shippingAddress: string;
}): Promise<OrderDetail> {
  const id = `BLW${102500 + orders.length}`;
  const product = products.find((p) => p.sku === body.items[0]?.sku) ?? products[0]!;
  const customer =
    customers.find((c) => c.id === body.customerId) ??
    (body.customer
      ? {
          id: `cus_${Date.now()}`,
          name: body.customer.name,
          phone: body.customer.phone,
          email: body.customer.email ?? null,
          verified: body.customer.verified ?? false,
        }
      : customers[0]!);
  if (body.customer && !body.customerId) customers = [customer, ...customers];

  const row: OrderRow = {
    id,
    date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    customer: customer.name,
    phone: customer.phone,
    item: product.name.split(" ")[0] ?? product.name,
    category: `(${product.detailLine || "1 g"})`,
    filterCategory: product.category,
    channel: body.channel ?? "Website",
    total: product.price.toLocaleString("en-IN"),
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Pending",
    fulfilmentTone: "warn",
  };
  orders = [row, ...orders];
  return demoGetOrder(id);
}

export async function demoUpdateFulfilment(orderId: string, body: { fulfilmentStatus: string }) {
  orders = orders.map((o) =>
    o.id === orderId
      ? {
          ...o,
          fulfilment: body.fulfilmentStatus,
          fulfilmentTone: body.fulfilmentStatus === "Delivered" || body.fulfilmentStatus === "Shipped" ? "ok" : "warn",
        }
      : o,
  );
  return demoGetOrder(orderId);
}

export async function demoDispatchOrder(
  orderId: string,
  body: { courierName?: string; trackingNumber?: string; dispatchDate?: string; shippingService?: string; customerNote?: string },
) {
  orders = orders.map((o) =>
    o.id === orderId ? { ...o, fulfilment: "Shipped", fulfilmentTone: "ok" as const } : o,
  );
  const detail = await demoGetOrder(orderId);
  return {
    ...detail,
    courierName: body.courierName ?? "BlueDart",
    trackingNumber: body.trackingNumber ?? `DEMO${orderId.slice(-6)}`,
    dispatchDate: body.dispatchDate ?? new Date().toISOString().slice(0, 10),
    shippingService: body.shippingService ?? "Standard",
    customerNote: body.customerNote ?? null,
  };
}

export async function demoBulkReadyToPack(orderIds: string[]) {
  orders = orders.map((o) =>
    orderIds.includes(o.id) ? { ...o, fulfilment: "Ready to pack", fulfilmentTone: "warn" as const } : o,
  );
  return { updated: orderIds.length, orderIds };
}

export async function demoExportOrders() {
  const header = "id,date,customer,phone,item,total,payment,fulfilment,channel\n";
  const rows = orders
    .map((o) =>
      [o.id, o.date, o.customer, o.phone, `${o.item} ${o.category}`, o.total, o.payment, o.fulfilment, o.channel]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`)
        .join(","),
    )
    .join("\n");
  downloadText("bilwa-orders-demo.csv", header + rows);
}

export async function demoListProducts(params: {
  q?: string;
  category?: string;
  status?: string;
  documentation?: string;
  lowStockOnly?: boolean;
  page?: number;
  perPage?: number;
} = {}): Promise<PagedProducts> {
  let items = [...products];
  const q = params.q?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }
  if (params.category && params.category !== "all") {
    items = items.filter((p) => p.category.toLowerCase().includes(params.category!.toLowerCase()));
  }
  if (params.status && params.status !== "all") {
    items = items.filter((p) => p.status.toLowerCase() === params.status!.toLowerCase());
  }
  if (params.documentation && params.documentation !== "all") {
    items = items.filter((p) => p.documentation.toLowerCase().includes(params.documentation!.toLowerCase()));
  }
  if (params.lowStockOnly) items = items.filter((p) => p.stock <= 10);
  const page = paginate(items, params.page, params.perPage ?? 24);
  return { ...page, stats: clone(PRODUCT_STATS) };
}

export async function demoSuggestNextSku(productType: string) {
  const codeMap: Record<string, string> = {
    "Gold Coin": "GC",
    "Gold Bar": "GB",
    "Gold Jewellery": "GJ",
    "Silver Coin": "SC",
    "Silver Bar": "SB",
    "Silver Article": "SA",
  };
  const prefix = `BLW-${codeMap[productType] ?? "XX"}`;
  skuSeq += 1;
  return {
    sku: `${prefix}-${String(skuSeq).padStart(3, "0")}`,
    prefix,
    nextNumber: skuSeq,
    productType,
  };
}

export async function demoGetProduct(sku: string): Promise<ProductRow> {
  const product = products.find((p) => p.sku === sku);
  if (!product) throw new Error("Product not found");
  return clone(product);
}

export async function demoExportProducts() {
  const header = "sku,name,category,stock,price,status\n";
  const rows = products
    .map((p) => [p.sku, p.name, p.category, p.stock, p.price, p.status].join(","))
    .join("\n");
  downloadText("bilwa-products-demo.csv", header + rows);
}

export async function demoListCustomers(params: { q?: string; page?: number; perPage?: number } = {}) {
  let items = [...customers];
  const q = params.q?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q),
    );
  }
  const page = paginate(items, params.page, params.perPage ?? 20);
  return { ...page, newToday: 2 };
}

export async function demoCreateCustomer(body: {
  name: string;
  phone: string;
  email?: string;
  verified?: boolean;
}) {
  const created: CrmCustomer = {
    id: `cus_${Date.now()}`,
    name: body.name,
    phone: body.phone,
    email: body.email ?? null,
    verified: body.verified ?? false,
  };
  customers = [created, ...customers];
  return created;
}

export async function demoPatchCustomer(
  id: string,
  body: Partial<{ name: string; phone: string; email: string | null; verified: boolean }>,
) {
  customers = customers.map((c) => (c.id === id ? { ...c, ...body } : c));
  const found = customers.find((c) => c.id === id);
  if (!found) throw new Error("Customer not found");
  return found;
}

export async function demoListInventory(params: {
  lowStockOnly?: boolean;
  page?: number;
  perPage?: number;
} = {}) {
  let items = inventoryFromProducts();
  if (params.lowStockOnly) items = items.filter((i) => i.stock <= 10);
  return paginate(items, params.page, params.perPage ?? 25);
}

export async function demoUpdateInventoryStock(
  sku: string,
  body: { stock: number } | { adjustBy: number },
) {
  const product = products.find((p) => p.sku === sku);
  if (!product) throw new Error("Product not found");
  const next = "stock" in body ? body.stock : product.stock + body.adjustBy;
  if (next < 0) throw new Error("Not enough stock to remove that many units");
  products = products.map((p) => (p.sku === sku ? { ...p, stock: next } : p));
  const updated = inventoryFromProducts().find((i) => i.sku === sku);
  if (!updated) throw new Error("Product not found");
  return updated;
}

export async function demoListMetalRates() {
  return { items: clone(metalRates) };
}

export async function demoUpsertMetalRate(body: {
  metal: string;
  purity: string;
  ratePerGram: number;
  currency?: string;
}) {
  const existing = metalRates.find((r) => r.metal === body.metal && r.purity === body.purity);
  if (existing) {
    metalRates = metalRates.map((r) =>
      r.id === existing.id
        ? {
            ...r,
            ratePerGram: body.ratePerGram,
            currency: body.currency ?? r.currency,
            updatedAt: new Date().toISOString(),
            updatedBy: "Demo Admin",
          }
        : r,
    );
    return metalRates.find((r) => r.id === existing.id)!;
  }
  const created: CrmMetalRate = {
    id: `rate_${Date.now()}`,
    metal: body.metal,
    purity: body.purity,
    ratePerGram: body.ratePerGram,
    currency: body.currency ?? "INR",
    updatedBy: "Demo Admin",
    updatedAt: new Date().toISOString(),
  };
  metalRates = [...metalRates, created];
  return created;
}

export async function demoSeedMetalRates() {
  return { ok: true, created: 0, skipped: metalRates.length, items: clone(metalRates) };
}

export async function demoListCertificates() {
  return { items: clone(certificates) };
}

export async function demoCreateCertificate(body: {
  title: string;
  sku?: string;
  productId?: string;
  status?: string;
  notes?: string;
  fileUrl?: string;
}) {
  const created: CrmCertificate = {
    id: `cert_${Date.now()}`,
    title: body.title,
    sku: body.sku,
    productId: body.productId,
    status: body.status ?? "Pending",
    notes: body.notes,
    fileUrl: body.fileUrl,
  };
  certificates = [created, ...certificates];
  return created;
}

export async function demoPatchCertificate(
  id: string,
  body: Partial<{ status: string; notes: string; title: string; fileUrl: string }>,
) {
  certificates = certificates.map((c) => (c.id === id ? { ...c, ...body } : c));
  const found = certificates.find((c) => c.id === id);
  if (!found) throw new Error("Certificate not found");
  return found;
}

export async function demoListCategories() {
  return { items: clone(categories) };
}

export async function demoCreateCategory(body: {
  name: string;
  slug?: string;
  parentId?: string | null;
  sortOrder?: number;
  enabled?: boolean;
}) {
  const created: CrmCategory = {
    id: `cat_${Date.now()}`,
    name: body.name,
    slug: body.slug ?? body.name.toLowerCase().replace(/\s+/g, "-"),
    parentId: body.parentId ?? null,
    sortOrder: body.sortOrder ?? categories.length + 1,
    enabled: body.enabled ?? true,
  };
  categories = [...categories, created];
  return created;
}

export async function demoPatchCategory(
  id: string,
  body: Partial<{ name: string; slug: string; parentId: string | null; sortOrder: number; enabled: boolean }>,
) {
  categories = categories.map((c) => (c.id === id ? { ...c, ...body } : c));
  const found = categories.find((c) => c.id === id);
  if (!found) throw new Error("Category not found");
  return found;
}

export async function demoListEnquiries() {
  return { items: clone(enquiries) };
}

export async function demoPatchEnquiry(id: string, body: Partial<{ status: string; message: string }>) {
  enquiries = enquiries.map((e) => (e.id === id ? { ...e, ...body } : e));
  const found = enquiries.find((e) => e.id === id);
  if (!found) throw new Error("Enquiry not found");
  return found;
}

export async function demoGetSettings() {
  return clone(settings);
}

export async function demoUpdateDelivery(
  orderId: string,
  body: { trackingNumber?: string; fulfilmentStatus: string },
) {
  const detail = await demoGetOrder(orderId);
  return {
    ...detail,
    fulfilmentLabel: body.fulfilmentStatus,
    trackingNumber: body.trackingNumber ?? detail.trackingNumber,
    delivery: {
      byPartner: settings.deliveryByPartner,
      partnerName: settings.deliveryPartnerName,
      trackingNumber: body.trackingNumber ?? detail.delivery?.trackingNumber ?? "",
      status: body.fulfilmentStatus,
      statusUrlConfigured: Boolean(settings.deliveryStatusUrl),
      updatedAt: "Just now",
    },
  };
}

export async function demoRefreshDelivery(orderId: string) {
  const detail = await demoGetOrder(orderId);
  if (!settings.deliveryByPartner || !settings.deliveryStatusUrl) {
    throw new Error("Turn on the delivery partner and add a status URL in Settings.");
  }
  return detail;
}

export async function demoUpdateSettings(body: CrmSettings) {
  settings = { ...body };
  return clone(settings);
}

export async function demoSeedDemo() {
  return {
    ok: true,
    seeded: {
      products: products.length,
      orders: orders.length,
      customers: customers.length,
      categories: categories.length,
    },
  };
}

export async function demoPreviewProductPricing(body: {
  metalWeightG: number;
  metalRatePerGram: number;
  convenienceFee?: number;
  packagingFee?: number;
  insuranceCost?: number;
  insuranceCoveredByBilwa?: boolean;
  shippingFee?: number;
  discountPercent?: number;
  gstPercent?: number;
}): Promise<PricingBreakdown> {
  const baseMetalValue = body.metalWeightG * body.metalRatePerGram;
  const convenienceFee = body.convenienceFee ?? 0;
  const packagingFee = body.packagingFee ?? 0;
  const insuranceInMrp = body.insuranceCoveredByBilwa ? 0 : body.insuranceCost ?? 0;
  const shippingFee = body.shippingFee ?? 0;
  const taxableSubtotal = baseMetalValue + convenienceFee + packagingFee + insuranceInMrp + shippingFee;
  const gstPercent = body.gstPercent ?? 3;
  const gst = (taxableSubtotal * gstPercent) / 100;
  const mrp = taxableSubtotal + gst;
  const discountPercent = body.discountPercent ?? 0;
  const discountAmount = (mrp * discountPercent) / 100;
  return {
    baseMetalValue,
    convenienceFee,
    packagingFee,
    insuranceInMrp,
    shippingFee,
    taxableSubtotal,
    gst,
    gstPercent,
    mrp,
    discountPercent,
    discountAmount,
    sellingPrice: mrp - discountAmount,
  };
}

export async function demoCreateProductDraft(body: {
  metal: string;
  name: string;
  sku: string;
  productType: string;
  collection?: string;
  shortDescription: string;
  tags?: string[];
  featuredOnStorefront?: boolean;
}) {
  const id = `draft_${draftSeq++}`;
  const draft = emptyWizard({
    id,
    sku: body.sku,
    name: body.name,
    metal: body.metal === "Silver" ? "Silver" : "Gold",
    productType: body.productType,
    collection: body.collection,
    shortDescription: body.shortDescription,
    tags: body.tags ?? [],
    featuredOnStorefront: body.featuredOnStorefront ?? false,
  });
  drafts.set(id, draft);
  return clone(draft);
}

export async function demoGetProductDraft(id: string) {
  const draft = drafts.get(id);
  if (!draft) throw new Error("Draft not found");
  return clone(draft);
}

export async function demoPatchProductDraft(id: string, body: Record<string, unknown>) {
  const draft = drafts.get(id);
  if (!draft) throw new Error("Draft not found");
  const next = { ...draft, ...body } as WizardProduct;
  next.readiness = {
    basics: Boolean(next.name && next.sku && next.shortDescription),
    details: Boolean(next.purity && next.metalWeightG),
    pricing: Boolean(next.metalRatePerGram),
    photos: (next.photos?.length ?? 0) > 0,
    certificatesWarning: (next.documents?.length ?? 0) === 0,
  };
  drafts.set(id, next);
  return clone(next);
}

export async function demoPublishProductDraft(id: string) {
  const draft = await demoPatchProductDraft(id, { status: "Published" });
  const row: ProductRow = {
    id: draft.id,
    name: draft.name,
    sku: draft.sku,
    category: draft.productType,
    detailLine: draft.detailLine || `${draft.metalWeightG ?? 1} g`,
    metalLine: draft.metalLine,
    thumb: (draft.thumb as ProductRow["thumb"]) || "gcoin",
    stock: draft.stock,
    price: Math.round((draft.metalWeightG ?? 1) * (draft.metalRatePerGram ?? 7250)),
    priceType: "Live-rate",
    packWeight: draft.packWeight,
    box: draft.box ?? "Standard",
    hsn: "7114",
    documentation: "Ready",
    status: "Published",
  };
  products = [row, ...products.filter((p) => p.sku !== row.sku)];
  return draft;
}

export async function demoListCatalogFilters(surface?: string) {
  const items = surface ? filterGroups.filter((g) => g.surface === surface) : filterGroups;
  return {
    items: clone(items),
    surfaces: [
      "gifting",
      "corporate",
      "coins-bars",
      "silver-coins-bars",
      "search",
      "gemstones",
      "rudraksh",
      "best-sellers",
      "signature",
    ],
  };
}

export async function demoCreateCatalogFilter(body: {
  surface: string;
  key: string;
  label: string;
  type?: string;
  note?: string;
  sortOrder?: number;
  enabled?: boolean;
  options?: Array<{ id?: string; label: string; sortOrder?: number; enabled?: boolean }>;
}) {
  const created: CatalogFilterGroup = {
    id: `fg_${Date.now()}`,
    surface: body.surface,
    key: body.key,
    label: body.label,
    type: body.type ?? "multi",
    note: body.note,
    sortOrder: body.sortOrder ?? filterGroups.length + 1,
    enabled: body.enabled ?? true,
    options: (body.options ?? []).map((o, i) => ({
      id: o.id ?? `opt_${i}`,
      label: o.label,
      sortOrder: o.sortOrder ?? i + 1,
      enabled: o.enabled ?? true,
    })),
  };
  filterGroups = [...filterGroups, created];
  return created;
}

export async function demoPatchCatalogFilter(
  id: string,
  body: Partial<{
    label: string;
    type: string;
    note: string | null;
    sortOrder: number;
    enabled: boolean;
    options: Array<{ id: string; label: string; sortOrder?: number; enabled?: boolean }>;
  }>,
) {
  filterGroups = filterGroups.map((g) => {
    if (g.id !== id) return g;
    return {
      ...g,
      ...body,
      note: body.note === null ? undefined : body.note ?? g.note,
      options: body.options
        ? body.options.map((o, i) => ({
            id: o.id,
            label: o.label,
            sortOrder: o.sortOrder ?? i + 1,
            enabled: o.enabled ?? true,
          }))
        : g.options,
    };
  });
  const found = filterGroups.find((g) => g.id === id);
  if (!found) throw new Error("Filter not found");
  return found;
}

export async function demoAddCatalogFilterOption(
  id: string,
  body: { id?: string; label: string; color?: string; sortOrder?: number; enabled?: boolean },
) {
  filterGroups = filterGroups.map((g) => {
    if (g.id !== id) return g;
    return {
      ...g,
      options: [
        ...g.options,
        {
          id: body.id ?? `opt_${Date.now()}`,
          label: body.label,
          ...(body.color ? { color: body.color } : {}),
          sortOrder: body.sortOrder ?? g.options.length + 1,
          enabled: body.enabled ?? true,
        },
      ],
    };
  });
  const found = filterGroups.find((g) => g.id === id);
  if (!found) throw new Error("Filter not found");
  return found;
}

export async function demoPatchCatalogFilterOption(
  id: string,
  optionId: string,
  body: Partial<{ label: string; color: string | null; sortOrder: number; enabled: boolean }>,
) {
  filterGroups = filterGroups.map((g) => {
    if (g.id !== id) return g;
    return {
      ...g,
      options: g.options.map((o) => {
        if (o.id !== optionId) return o;
        const { color, ...rest } = body;
        const next = { ...o, ...rest };
        if (color === undefined) return next;
        return color ? { ...next, color } : { ...next, color: undefined };
      }),
    };
  });
  const found = filterGroups.find((g) => g.id === id);
  if (!found) throw new Error("Filter not found");
  return found;
}

export async function demoSeedCatalogFilters() {
  filterGroups = clone(DEMO_CATALOG_FILTERS);
  return {
    ok: true,
    created: filterGroups.length,
    skipped: 0,
    items: clone(filterGroups),
  };
}

export async function demoListLandingContent(page?: string) {
  const items = page ? landingSections.filter((s) => s.pageKey === page) : landingSections;
  return {
    items: clone(items),
    pages: [...DEMO_LANDING_PAGES],
    types: [...DEMO_LANDING_TYPES],
  };
}

export async function demoCreateLandingSection(body: {
  pageKey: string;
  sectionKey: string;
  type: string;
  label: string;
  sortOrder?: number;
  enabled?: boolean;
  payload?: Record<string, unknown>;
}) {
  const created: LandingSection = {
    id: `ls_${Date.now()}`,
    pageKey: body.pageKey,
    sectionKey: body.sectionKey,
    type: body.type,
    label: body.label,
    sortOrder: body.sortOrder ?? landingSections.length,
    enabled: body.enabled ?? true,
    payload: body.payload ?? {},
  };
  landingSections = [...landingSections, created];
  return created;
}

export async function demoPatchLandingSection(
  id: string,
  body: Partial<{
    label: string;
    sortOrder: number;
    enabled: boolean;
    type: string;
    payload: Record<string, unknown>;
  }>,
) {
  landingSections = landingSections.map((s) => (s.id === id ? { ...s, ...body } : s));
  const found = landingSections.find((s) => s.id === id);
  if (!found) throw new Error("Section not found");
  return found;
}

export async function demoGetLandingSection(id: string) {
  const found = landingSections.find((s) => s.id === id);
  if (!found) throw new Error("Section not found");
  return clone(found);
}

export async function demoSeedLandingContent() {
  landingSections = clone(DEMO_LANDING_SECTIONS);
  return {
    ok: true,
    created: landingSections.length,
    skipped: 0,
    items: clone(landingSections),
  };
}

/* Media library — uploads live only in this tab (object URLs). */

let mediaItems: MediaItem[] = [
  ["gold-silver", "Bilva gold coin and silver bar keepsakes"],
  ["rudraksh", "Rudraksha bead on ivory silk"],
  ["gemstones", "Emerald, sapphire and ruby on silk and stone"],
  ["gifting", "Bilva gift box with gold ribbon and coin"],
].map(([slug, alt], i) => ({
  id: `fil_demo_menu_${i + 1}`,
  url: `/images/demo-menu/${slug}.webp`,
  name: `${slug}.webp`,
  mimeType: "image/webp",
  size: 70_000,
  folder: "menu",
  alt: alt!,
  createdAt: new Date(Date.UTC(2026, 0, 1)).toISOString(),
}));

export async function demoListMedia(params: {
  folder?: string;
  q?: string;
  page?: number;
  perPage?: number;
}): Promise<MediaListResponse> {
  const q = params.q?.trim().toLowerCase();
  const filtered = mediaItems.filter(
    (m) =>
      (!params.folder || m.folder === params.folder) &&
      (!q || m.name.toLowerCase().includes(q) || m.alt.toLowerCase().includes(q)),
  );
  const perPage = params.perPage ?? 40;
  const page = paginate(filtered, params.page ?? 1, perPage);
  return {
    items: clone(page.items),
    total: filtered.length,
    page: params.page ?? 1,
    perPage,
    pages: Math.max(1, Math.ceil(filtered.length / perPage)),
    folders: [...new Set(mediaItems.map((m) => m.folder))].sort(),
  };
}

export async function demoUploadMedia(file: File, opts: { folder?: string; alt?: string }) {
  const item: MediaItem = {
    id: `fil_demo_${Date.now()}`,
    url: URL.createObjectURL(file),
    name: file.name,
    mimeType: file.type,
    size: file.size,
    folder: opts.folder || "general",
    alt: opts.alt ?? "",
    createdAt: new Date().toISOString(),
  };
  mediaItems = [item, ...mediaItems];
  return clone(item);
}

export async function demoPatchMedia(
  id: string,
  body: Partial<{ alt: string; name: string; folder: string }>,
) {
  mediaItems = mediaItems.map((m) => (m.id === id ? { ...m, ...body } : m));
  const found = mediaItems.find((m) => m.id === id);
  if (!found) throw new Error("Image not found");
  return clone(found);
}

export async function demoDeleteMedia(id: string) {
  mediaItems = mediaItems.filter((m) => m.id !== id);
}
