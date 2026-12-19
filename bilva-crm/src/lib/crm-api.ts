import { apiRequest, getAccessToken } from "@/lib/auth";
import { isCrmDemoMode } from "@/lib/crm-demo-mode";
import * as demo from "@/lib/crm-demo";
import type { OrderDetail } from "@/components/dashboard/order-detail-data";
import type { OrderRow, OrderTone } from "@/components/dashboard/orders-data";
import type { ProductRow } from "@/components/dashboard/products-data";

const API_BASE = process.env["NEXT_PUBLIC_API_URL"] ?? "https://api.bilva.com/api/v1";

export type KpiCard = {
  label: string;
  value: string;
  delta: string;
  deltaLabel: string;
  trend: "up" | "down";
  tone: "positive" | "amber" | "negative";
  spark?: number[];
};

export type DashboardOverview = {
  kpis: KpiCard[];
  chart: Array<{ day: string; orders: number; revenue: number }>;
  actionItems: Array<{
    title: string;
    detail: string;
    href: string;
    cta: string;
    tone: "positive" | "amber" | "negative";
  }>;
  recentOrders: Array<{
    id: string;
    customer: string;
    item: string;
    amount: string;
    status: "Packed" | "Pending" | "Shipped" | string;
  }>;
  fulfillment: Array<{ label: string; value: number; count: string; color: string }>;
  inventoryWatch: Array<{ item: string; available: number; status: "Low stock" | "OK" | string }>;
  customers: { total: number; newToday: number };
};

export type PagedOrders = {
  items: OrderRow[];
  stats: Array<{ label: string; value: string; icon: string }>;
  total: number;
  page: number;
  perPage: number;
  pages: number;
};

export type PagedProducts = {
  items: ProductRow[];
  stats: Array<{ label: string; value: string; icon: string; warn?: boolean }>;
  total: number;
  page: number;
  perPage: number;
  pages: number;
};

export type CrmCustomer = {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  verified?: boolean;
};

export type CrmCategory = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  enabled: boolean;
};

export type CrmCertificate = {
  id: string;
  productId?: string | null;
  sku?: string | null;
  title: string;
  status: "Pending" | "Approved" | "Rejected" | string;
  notes?: string | null;
  fileUrl?: string | null;
};

export type CrmMetalRate = {
  id: string;
  metal: "Gold" | "Silver" | string;
  purity: string;
  ratePerGram: number;
  currency: string;
  updatedBy?: string | null;
  updatedAt?: string | null;
};

export function downloadEnquiry(id: string, name: string) {
  return downloadCsv("/crm/enquiries/" + encodeURIComponent(id) + "/attachment", name);
}
export type CrmEnquiry = {
  attachmentName?: string;
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string | null;
  message: string;
  status: "New" | "In progress" | "Closed" | string;
  createdAt?: string | null;
};

export type CrmInventoryItem = {
  sku: string;
  name: string;
  category: string;
  stock: number;
  status: string;
  thumb?: string;
};

export type CrmSettings = {
  name: string;
  currency: string;
  timezone: string;
  deliveryByPartner: boolean;
  deliveryPartnerName: string;
  deliveryWebhookSecret: string;
  deliveryStatusUrl: string;
};

function qs(params: Record<string, string | number | boolean | undefined | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || value === "all") continue;
    search.set(key, String(value));
  }
  const s = search.toString();
  return s ? `?${s}` : "";
}

async function downloadCsv(path: string, filename: string) {
  const headers = new Headers();
  const token = getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers,
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(body.error?.message ?? "Export failed");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function getDashboardOverview() {
  if (isCrmDemoMode()) return demo.demoGetDashboardOverview();
  return apiRequest<DashboardOverview>("/crm/dashboard/overview");
}

export function listOrders(
  params: {
    q?: string;
    fulfilment?: string;
    payment?: string;
    category?: string;
    channel?: string;
    from?: string;
    to?: string;
    page?: number;
    perPage?: number;
  } = {},
) {
  if (isCrmDemoMode()) return demo.demoListOrders(params);
  return apiRequest<PagedOrders>(`/crm/orders${qs(params)}`);
}

export function getOrder(orderId: string) {
  if (isCrmDemoMode()) return demo.demoGetOrder(orderId);
  return apiRequest<OrderDetail>(`/crm/orders/${encodeURIComponent(orderId)}`);
}

export function quoteStoreOrder(items: Array<{ sku: string; qty: number }>) {
  return apiRequest<{ total: number; lines: Array<{ sku: string; unitPrice: number }> }>(
    "/crm/orders/quote",
    { method: "POST", body: JSON.stringify({ items }) },
  );
}
export function changeOrder(id: string, action: string, reference?: string) {
  return apiRequest<OrderDetail>("/crm/orders/" + encodeURIComponent(id) + "/actions", {
    method: "POST",
    body: JSON.stringify({ action, reference }),
  });
}
export function createOrder(body: {
  expectedTotal: number;
  recipient: { name: string; phone: string; email?: string };
  requestKey: string;
  customerId?: string;
  customer?: { name: string; phone: string; email?: string; verified?: boolean };
  items: Array<{ sku: string; qty: number }>;
  channel?: string;
  shippingAddress: string;
  shippingAddressLines?: string[];
  pin?: string;
  deliveryNotes?: string;
  paymentStatus?: string;
  packaging?: number;
  insurance?: number;
}) {
  if (isCrmDemoMode()) return demo.demoCreateOrder(body);
  return apiRequest<OrderDetail>("/crm/orders", {
    headers: { "Idempotency-Key": body.requestKey },
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateFulfilment(
  orderId: string,
  body: { fulfilmentStatus: string; note?: string },
) {
  if (isCrmDemoMode()) return demo.demoUpdateFulfilment(orderId, body);
  return apiRequest<OrderDetail>(`/crm/orders/${encodeURIComponent(orderId)}/fulfilment`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function updateOrderDelivery(
  orderId: string,
  body: { trackingNumber?: string; fulfilmentStatus: string; note?: string },
) {
  if (isCrmDemoMode()) return demo.demoUpdateDelivery(orderId, body);
  return apiRequest<OrderDetail>(`/crm/orders/${encodeURIComponent(orderId)}/delivery`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function refreshOrderDelivery(orderId: string) {
  if (isCrmDemoMode()) return demo.demoRefreshDelivery(orderId);
  return apiRequest<OrderDetail>(`/crm/orders/${encodeURIComponent(orderId)}/delivery/refresh`, {
    method: "POST",
  });
}

export function dispatchOrder(
  orderId: string,
  body: {
    courierName?: string;
    trackingNumber?: string;
    dispatchDate?: string;
    shippingService?: string;
    customerNote?: string;
    sendUpdate?: boolean;
  },
) {
  if (isCrmDemoMode()) return demo.demoDispatchOrder(orderId, body);
  return apiRequest<OrderDetail>(`/crm/orders/${encodeURIComponent(orderId)}/dispatch`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function bulkReadyToPack(orderIds: string[], notifyCustomers = false) {
  if (isCrmDemoMode()) return demo.demoBulkReadyToPack(orderIds);
  return apiRequest<{ updated: number; orderIds: string[] }>("/crm/orders/bulk/ready-to-pack", {
    method: "POST",
    body: JSON.stringify({ orderIds, notifyCustomers }),
  });
}

export function exportOrders(ids: string[] = []) {
  if (isCrmDemoMode()) return demo.demoExportOrders();
  return downloadCsv(
    "/crm/orders/export" + (ids.length ? "?ids=" + encodeURIComponent(ids.join(",")) : ""),
    "bilva-orders.csv",
  );
}

export function listProducts(
  params: {
    q?: string;
    category?: string;
    status?: string;
    documentation?: string;
    lowStockOnly?: boolean;
    page?: number;
    perPage?: number;
  } = {},
) {
  if (isCrmDemoMode()) return demo.demoListProducts(params);
  return apiRequest<PagedProducts>(`/crm/products${qs(params)}`);
}

export function suggestNextSku(productType: string) {
  if (isCrmDemoMode()) return demo.demoSuggestNextSku(productType);
  return apiRequest<{
    sku: string;
    prefix: string;
    nextNumber: number;
    productType: string;
  }>(`/crm/products/next-sku${qs({ productType })}`);
}

export function getProduct(sku: string) {
  if (isCrmDemoMode()) return demo.demoGetProduct(sku);
  return apiRequest<ProductRow>(`/crm/products/${encodeURIComponent(sku)}`);
}

export function exportProducts() {
  if (isCrmDemoMode()) return demo.demoExportProducts();
  return downloadCsv("/crm/products/export", "bilva-products.csv");
}

export function listCustomers(params: { q?: string; page?: number; perPage?: number } = {}) {
  if (isCrmDemoMode()) return demo.demoListCustomers(params);
  return apiRequest<{
    items: CrmCustomer[];
    total: number;
    newToday: number;
    page: number;
    perPage: number;
    pages: number;
  }>(`/crm/customers${qs(params)}`);
}

export function createCustomer(body: {
  name: string;
  phone: string;
  email?: string;
  verified?: boolean;
}) {
  if (isCrmDemoMode()) return demo.demoCreateCustomer(body);
  return apiRequest<CrmCustomer>("/crm/customers", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchCustomer(
  id: string,
  body: Partial<{ name: string; phone: string; email: string | null; verified: boolean }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchCustomer(id, body);
  return apiRequest<CrmCustomer>(`/crm/customers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type PagedInventory = {
  items: CrmInventoryItem[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
};

export function listInventory(
  params: {
    lowStockOnly?: boolean;
    page?: number;
    perPage?: number;
  } = {},
) {
  if (isCrmDemoMode()) return demo.demoListInventory(params);
  return apiRequest<{ items: CrmInventoryItem[] }>(
    `/crm/inventory${qs({
      lowStockOnly: params.lowStockOnly ? true : undefined,
      page: params.page,
      perPage: params.perPage,
    })}`,
  ).then((res) => {
    // Backend may return a full list; paginate client-side when meta is absent.
    const page = Math.max(1, params.page ?? 1);
    const perPage = Math.max(1, params.perPage ?? 25);
    if (
      res &&
      typeof (res as PagedInventory).total === "number" &&
      typeof (res as PagedInventory).pages === "number"
    ) {
      return res as PagedInventory;
    }
    const items = res.items ?? [];
    const total = items.length;
    const start = (page - 1) * perPage;
    return {
      items: items.slice(start, start + perPage),
      total,
      page,
      perPage,
      pages: Math.max(1, Math.ceil(total / perPage)),
    };
  });
}

/** Set the exact quantity (`stock`) or add/remove units (`adjustBy`, negative removes). */
export type InventoryStockUpdate = { stock: number } | { adjustBy: number };

export function updateInventoryStock(sku: string, body: InventoryStockUpdate) {
  if (isCrmDemoMode()) return demo.demoUpdateInventoryStock(sku, body);
  return apiRequest<CrmInventoryItem>(`/crm/inventory/${encodeURIComponent(sku)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function listMetalRates() {
  if (isCrmDemoMode()) return demo.demoListMetalRates();
  return apiRequest<{ items: CrmMetalRate[] }>("/crm/metal-rates");
}

export function upsertMetalRate(body: {
  metal: string;
  purity: string;
  ratePerGram: number;
  currency?: string;
}) {
  if (isCrmDemoMode()) return demo.demoUpsertMetalRate(body);
  return apiRequest<CrmMetalRate>("/crm/metal-rates", {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function seedMetalRates() {
  if (isCrmDemoMode()) return demo.demoSeedMetalRates();
  return apiRequest<{
    ok: boolean;
    created: number;
    skipped: number;
    items: CrmMetalRate[];
  }>("/crm/metal-rates/seed", { method: "POST" });
}

export function listCertificates() {
  if (isCrmDemoMode()) return demo.demoListCertificates();
  return apiRequest<{ items: CrmCertificate[] }>("/crm/certificates");
}

export function createCertificate(body: {
  title: string;
  sku?: string;
  productId?: string;
  status?: string;
  notes?: string;
  fileUrl?: string;
}) {
  if (isCrmDemoMode()) return demo.demoCreateCertificate(body);
  return apiRequest<CrmCertificate>("/crm/certificates", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchCertificate(
  id: string,
  body: Partial<{ status: string; notes: string; title: string; fileUrl: string }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchCertificate(id, body);
  return apiRequest<CrmCertificate>(`/crm/certificates/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function listCategories(params: { parentId?: string } = {}) {
  if (isCrmDemoMode()) return demo.demoListCategories();
  return apiRequest<{ items: CrmCategory[] }>(
    `/crm/categories${qs({ parentId: params.parentId })}`,
  );
}

export function createCategory(body: {
  name: string;
  slug?: string;
  parentId?: string | null;
  sortOrder?: number;
  enabled?: boolean;
}) {
  if (isCrmDemoMode()) return demo.demoCreateCategory(body);
  return apiRequest<CrmCategory>("/crm/categories", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchCategory(
  id: string,
  body: Partial<{
    name: string;
    slug: string;
    parentId: string | null;
    sortOrder: number;
    enabled: boolean;
  }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchCategory(id, body);
  return apiRequest<CrmCategory>(`/crm/categories/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type CrmOffer = {
  id: string;
  code: string;
  title: string;
  detail: string;
  discountType: "percent" | "amount";
  discountValue: number;
  minSubtotal: number;
  active: boolean;
};

export function listOffers() {
  return apiRequest<{ items: CrmOffer[] }>("/crm/offers");
}

export function createOffer(body: {
  code: string;
  title: string;
  detail?: string;
  discountType: "percent" | "amount";
  discountValue: number;
  minSubtotal?: number;
  active?: boolean;
}) {
  return apiRequest<CrmOffer>("/crm/offers", { method: "POST", body: JSON.stringify(body) });
}

export function patchOffer(id: string, body: Partial<{ active: boolean; title: string; detail: string }>) {
  return apiRequest<CrmOffer>(`/crm/offers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type CrmInvoice = {
  id: string;
  invoiceNumber: string;
  orderId: string;
  customerName: string;
  taxableValue: string;
  gstAmount: string;
  cgst: string;
  sgst: string;
  total: string;
  status: string;
  issuedAt: string;
};

export function listInvoices() {
  return apiRequest<{ items: CrmInvoice[] }>("/crm/invoices");
}

export type CrmSupportTicket = {
  id: string;
  name: string;
  email: string;
  phone: string;
  orderId: string;
  issueType: string;
  message: string;
  status: string;
  createdAt: string;
};

export function listSupport() {
  return apiRequest<{ items: CrmSupportTicket[] }>("/crm/support");
}

export function patchSupport(id: string, status: string) {
  return apiRequest<{ id: string; status: string }>(`/crm/support/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function listVaultDesk() {
  return apiRequest<{
    accounts: { id: string; customer: string; balanceGrams: number }[];
    transactions: { id: string; type: string; grams: number; amount: number; createdAt: string }[];
  }>("/crm/vault");
}

export function listRewardsDesk() {
  return apiRequest<{
    accounts: { id: string; customer: string; points: number; wallet: number; referralCode: string; kycStatus: string }[];
    giftCards: { id: string; code: string; balance: number; active: boolean }[];
  }>("/crm/rewards");
}

export function createGiftCard(body: { code: string; balance: number }) {
  return apiRequest<{ id: string }>("/crm/gift-cards", { method: "POST", body: JSON.stringify(body) });
}

export type CrmCampaign = {
  id: string;
  name: string;
  channel: string;
  audience: string;
  message: string;
  status: string;
  sentCount: number;
};

export function listCampaigns() {
  return apiRequest<{ items: CrmCampaign[] }>("/crm/campaigns");
}

export function createCampaign(body: { name: string; channel: string; audience: string; message: string }) {
  return apiRequest<{ id: string }>("/crm/campaigns", { method: "POST", body: JSON.stringify(body) });
}

export function sendCampaign(id: string) {
  return apiRequest<{ id: string; status: string; sentCount: number }>(`/crm/campaigns/${encodeURIComponent(id)}/send`, {
    method: "POST",
    body: "{}",
  });
}

export type CrmQuote = {
  id: string;
  companyName: string;
  contactName: string;
  quantity: number;
  quoteValue: number;
  status: string;
  recipients: { name: string; city: string; pin: string }[];
};

export function listQuotes() {
  return apiRequest<{ items: CrmQuote[] }>("/crm/quotes");
}

export function createQuote(body: Record<string, unknown>) {
  return apiRequest<{ id: string }>("/crm/quotes", { method: "POST", body: JSON.stringify(body) });
}

export function patchQuote(id: string, status: string) {
  return apiRequest<{ id: string }>(`/crm/quotes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export type CrmJob = { id: string; orderId: string; presentation: string; message: string; status: string };

export function listProduction() {
  return apiRequest<{ items: CrmJob[] }>("/crm/production");
}

export function patchProduction(id: string, status: string) {
  return apiRequest<{ id: string }>(`/crm/production/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export type CrmApproval = { id: string; kind: string; title: string; detail: string; status: string };

export function listApprovals() {
  return apiRequest<{ items: CrmApproval[] }>("/crm/approvals");
}

export function createApproval(body: { kind: string; title: string; detail?: string }) {
  return apiRequest<{ id: string }>("/crm/approvals", { method: "POST", body: JSON.stringify(body) });
}

export function decideApproval(id: string, status: "Approved" | "Rejected") {
  return apiRequest<{ id: string }>(`/crm/approvals/${encodeURIComponent(id)}/decide`, {
    method: "POST",
    body: JSON.stringify({ status }),
  });
}

export function listInsights() {
  return apiRequest<{ items: { id: string; title: string; detail: string; confidence: string }[] }>("/crm/insights");
}

export function listCouriers() {
  return apiRequest<{ items: { id: string; name: string; insured: boolean; note: string }[]; source: string }>("/crm/couriers");
}

export function checkShipping(pin: string) {
  return apiRequest<{ pin: string; serviceable: boolean; courier: string | null; eta: string | null; insured: boolean }>(
    "/crm/shipping?pin=" + encodeURIComponent(pin),
  );
}

export function listEnquiries() {
  if (isCrmDemoMode()) return demo.demoListEnquiries();
  return apiRequest<{ items: CrmEnquiry[] }>("/crm/enquiries");
}

export function patchEnquiry(id: string, body: Partial<{ status: string; message: string }>) {
  if (isCrmDemoMode()) return demo.demoPatchEnquiry(id, body);
  return apiRequest<CrmEnquiry>(`/crm/enquiries/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function getSettings() {
  if (isCrmDemoMode()) return demo.demoGetSettings();
  return apiRequest<CrmSettings>("/crm/settings");
}

export function updateSettings(body: CrmSettings) {
  if (isCrmDemoMode()) return demo.demoUpdateSettings(body);
  return apiRequest<CrmSettings>("/crm/settings", {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function seedDemo() {
  if (isCrmDemoMode()) return demo.demoSeedDemo();
  return apiRequest<{
    ok: boolean;
    seeded: Record<string, number>;
  }>("/crm/seed-demo", { method: "POST" });
}

/* ─── Product wizard (4-step add flow) ──────────────────────────────────── */

export type WizardProductDto = import("@/components/dashboard/add-product/types").WizardProduct;
export type PricingBreakdownDto =
  import("@/components/dashboard/add-product/types").PricingBreakdown;

export function previewProductPricing(body: {
  metalWeightG: number;
  metalRatePerGram: number;
  convenienceFee?: number;
  packagingFee?: number;
  insuranceCost?: number;
  insuranceCoveredByBilva?: boolean;
  shippingFee?: number;
  discountPercent?: number;
  gstPercent?: number;
}) {
  if (isCrmDemoMode()) return demo.demoPreviewProductPricing(body);
  return apiRequest<PricingBreakdownDto>("/crm/products/price-preview", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function createProductDraft(body: {
  metal: string;
  name: string;
  sku: string;
  productType: string;
  collection?: string;
  shortDescription: string;
  tags?: string[];
  featuredOnStorefront?: boolean;
}) {
  if (isCrmDemoMode()) return demo.demoCreateProductDraft(body);
  return apiRequest<WizardProductDto>("/crm/products/drafts", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getProductDraft(id: string) {
  if (isCrmDemoMode()) return demo.demoGetProductDraft(id);
  return apiRequest<WizardProductDto>(`/crm/products/drafts/${encodeURIComponent(id)}`);
}

export function patchProductBasics(
  id: string,
  body: Partial<{
    metal: string;
    name: string;
    sku: string;
    productType: string;
    collection: string;
    shortDescription: string;
    tags: string[];
    featuredOnStorefront: boolean;
  }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchProductDraft(id, body);
  return apiRequest<WizardProductDto>(`/crm/products/drafts/${encodeURIComponent(id)}/basics`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function patchProductDetails(
  id: string,
  body: Partial<{
    purity: string;
    metalWeightG: number;
    finish: string;
    design: string;
    shape: string;
    hsn?: string;
    hallmarkRef: string;
    stock: number;
    lowStockAt: number;
    inStock: boolean;
    packWeight: number;
    packLengthCm: number;
    packWidthCm: number;
    packHeightCm: number;
  }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchProductDraft(id, body);
  return apiRequest<WizardProductDto>(`/crm/products/drafts/${encodeURIComponent(id)}/details`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function patchProductPricing(
  id: string,
  body: Partial<{
    metalRatePerGram: number;
    convenienceFee: number;
    packagingFee: number;
    insuranceCost: number;
    insuranceCoveredByBilva: boolean;
    shippingFee: number;
    saleEnabled: boolean;
    discountPercent: number;
    saleStarts: string | null;
    saleEnds: string | null;
    saleMode: string;
    gstPercent: number;
  }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchProductDraft(id, body);
  return apiRequest<WizardProductDto>(`/crm/products/drafts/${encodeURIComponent(id)}/pricing`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function patchProductMedia(
  id: string,
  body: Partial<{
    photos: Array<{ url: string; caption?: string; isCover?: boolean; sortOrder?: number }>;
    documents: Array<{ name: string; url?: string | null; status?: string }>;
    hallmarkRef: string;
    showCertificateOnPage: boolean;
    publishTo: string;
    visibleInSearch: boolean;
  }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchProductDraft(id, body);
  return apiRequest<WizardProductDto>(`/crm/products/drafts/${encodeURIComponent(id)}/media`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function publishProductDraft(id: string) {
  if (isCrmDemoMode()) return demo.demoPublishProductDraft(id);
  return apiRequest<WizardProductDto>(`/crm/products/drafts/${encodeURIComponent(id)}/publish`, {
    method: "POST",
  });
}

/* ─── Landing catalog filters ───────────────────────────────────────────── */

export type CatalogFilterSurface =
  | "gifting"
  | "corporate"
  | "coins-bars"
  | "silver-coins-bars"
  | "search"
  | "gemstones"
  | "rudraksh"
  | "best-sellers"
  | "signature";

export type CatalogFilterOption = {
  id: string;
  label: string;
  /** Hex swatch for `color` groups. */
  color?: string;
  sortOrder: number;
  enabled: boolean;
};

export type CatalogFilterGroup = {
  id: string;
  surface: CatalogFilterSurface | string;
  key: string;
  label: string;
  type: string;
  note?: string;
  sortOrder: number;
  enabled: boolean;
  options: CatalogFilterOption[];
  updatedAt?: string | null;
};

export function listCatalogFilters(surface?: string) {
  if (isCrmDemoMode()) return demo.demoListCatalogFilters(surface);
  return apiRequest<{ items: CatalogFilterGroup[]; surfaces: string[] }>(
    `/crm/catalog-filters${qs({ surface })}`,
  );
}

export function createCatalogFilter(body: {
  surface: string;
  key: string;
  label: string;
  type?: string;
  note?: string;
  sortOrder?: number;
  enabled?: boolean;
  options?: Array<{ id?: string; label: string; sortOrder?: number; enabled?: boolean }>;
}) {
  if (isCrmDemoMode()) return demo.demoCreateCatalogFilter(body);
  return apiRequest<CatalogFilterGroup>("/crm/catalog-filters", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchCatalogFilter(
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
  if (isCrmDemoMode()) return demo.demoPatchCatalogFilter(id, body);
  return apiRequest<CatalogFilterGroup>(`/crm/catalog-filters/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function addCatalogFilterOption(
  id: string,
  body: { id?: string; label: string; color?: string; sortOrder?: number; enabled?: boolean },
) {
  if (isCrmDemoMode()) return demo.demoAddCatalogFilterOption(id, body);
  return apiRequest<CatalogFilterGroup>(`/crm/catalog-filters/${encodeURIComponent(id)}/options`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchCatalogFilterOption(
  id: string,
  optionId: string,
  body: Partial<{ label: string; color: string | null; sortOrder: number; enabled: boolean }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchCatalogFilterOption(id, optionId, body);
  return apiRequest<CatalogFilterGroup>(
    `/crm/catalog-filters/${encodeURIComponent(id)}/options/${encodeURIComponent(optionId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export function seedCatalogFilters() {
  if (isCrmDemoMode()) return demo.demoSeedCatalogFilters();
  return apiRequest<{
    ok: boolean;
    created: number;
    skipped: number;
    items: CatalogFilterGroup[];
  }>("/crm/catalog-filters/seed", { method: "POST" });
}

/* ─── Landing site content ──────────────────────────────────────────────── */

export type LandingSection = {
  id: string;
  pageKey: string;
  sectionKey: string;
  type: string;
  label: string;
  sortOrder: number;
  enabled: boolean;
  payload: Record<string, unknown>;
  updatedAt?: string | null;
};

export function listLandingContent(page?: string) {
  if (isCrmDemoMode()) return demo.demoListLandingContent(page);
  return apiRequest<{ items: LandingSection[]; pages: string[]; types: string[] }>(
    `/crm/landing-content${qs({ page })}`,
  );
}

export function createLandingSection(body: {
  pageKey: string;
  sectionKey: string;
  type: string;
  label: string;
  sortOrder?: number;
  enabled?: boolean;
  payload?: Record<string, unknown>;
}) {
  if (isCrmDemoMode()) return demo.demoCreateLandingSection(body);
  return apiRequest<LandingSection>("/crm/landing-content", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchLandingSection(
  id: string,
  body: Partial<{
    label: string;
    sortOrder: number;
    enabled: boolean;
    type: string;
    payload: Record<string, unknown>;
  }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchLandingSection(id, body);
  return apiRequest<LandingSection>(`/crm/landing-content/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function getLandingSection(id: string) {
  if (isCrmDemoMode()) return demo.demoGetLandingSection(id);
  return apiRequest<LandingSection>(`/crm/landing-content/${encodeURIComponent(id)}`);
}

export function seedLandingContent() {
  if (isCrmDemoMode()) return demo.demoSeedLandingContent();
  return apiRequest<{
    ok: boolean;
    created: number;
    skipped: number;
    items: LandingSection[];
  }>("/crm/landing-content/seed", { method: "POST" });
}

/** Upload landing `/images/...` assets into MinIO and rewrite CMS + product URLs. */
export function importLandingMedia() {
  if (isCrmDemoMode()) {
    return Promise.resolve({ ok: true, sections: 0, products: 0, images: 0 });
  }
  return apiRequest<{
    ok: boolean;
    sections: number;
    products: number;
    images: number;
  }>("/crm/landing-content/import-media", { method: "POST" });
}

/* ─── Media library ─────────────────────────────────────────────────────── */

export const MEDIA_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif";
export const MEDIA_MAX_BYTES = 10 * 1024 * 1024;

export type MediaItem = {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  size: number;
  folder: string;
  alt: string;
  createdAt: string | null;
};

export type MediaListResponse = {
  items: MediaItem[];
  total: number;
  page: number;
  perPage: number;
  pages: number;
  folders: string[];
};

export function listMedia(
  params: { folder?: string; q?: string; page?: number; perPage?: number } = {},
) {
  if (isCrmDemoMode()) return demo.demoListMedia(params);
  return apiRequest<MediaListResponse>(`/crm/media${qs(params)}`);
}

/** Validate locally, sign, PUT the bytes straight to object storage, then confirm. */
export async function uploadMedia(file: File, opts: { folder?: string; alt?: string } = {}) {
  if (
    !(opts.folder === "certificates" && file.type === "application/pdf") &&
    !MEDIA_ACCEPT.split(",").includes(file.type)
  ) {
    throw new Error("Only JPEG, PNG, WebP, GIF or AVIF images are allowed");
  }
  if (file.size > MEDIA_MAX_BYTES) throw new Error("Images must be 10 MB or smaller");
  if (isCrmDemoMode()) return demo.demoUploadMedia(file, opts);

  const signed = await apiRequest<{
    id: string;
    uploadUrl: string;
    headers: Record<string, string>;
  }>("/crm/media/sign", {
    method: "POST",
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
      folder: opts.folder || "general",
      alt: opts.alt,
    }),
  });
  const put = await fetch(signed.uploadUrl, { method: "PUT", headers: signed.headers, body: file });
  if (!put.ok) throw new Error(`Upload failed (${put.status})`);
  return apiRequest<MediaItem>(`/crm/media/${encodeURIComponent(signed.id)}/complete`, {
    method: "POST",
  });
}

export function patchMedia(
  id: string,
  body: Partial<{ alt: string; name: string; folder: string }>,
) {
  if (isCrmDemoMode()) return demo.demoPatchMedia(id, body);
  return apiRequest<MediaItem>(`/crm/media/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteMedia(id: string) {
  if (isCrmDemoMode()) return demo.demoDeleteMedia(id);
  return apiRequest<void>(`/crm/media/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export type { OrderRow, OrderTone, ProductRow, OrderDetail };
