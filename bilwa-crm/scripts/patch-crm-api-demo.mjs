import fs from "node:fs";

const path = new URL("../src/lib/crm-api.ts", import.meta.url);
let s = fs.readFileSync(path, "utf8");

if (!s.includes('from "@/lib/crm-demo-mode"')) {
  s = s.replace(
    'import { apiRequest, getAccessToken } from "@/lib/auth";',
    `import { apiRequest, getAccessToken } from "@/lib/auth";
import { isCrmDemoMode } from "@/lib/crm-demo-mode";
import * as demo from "@/lib/crm-demo";`,
  );
}

const patches = [
  [
    `export function getDashboardOverview() {
  return apiRequest<DashboardOverview>("/crm/dashboard/overview");
}`,
    `export function getDashboardOverview() {
  if (isCrmDemoMode()) return demo.demoGetDashboardOverview();
  return apiRequest<DashboardOverview>("/crm/dashboard/overview");
}`,
  ],
  [
    `} = {}) {
  return apiRequest<PagedOrders>(\`/crm/orders\${qs(params)\`);
}`,
    `} = {}) {
  if (isCrmDemoMode()) return demo.demoListOrders(params);
  return apiRequest<PagedOrders>(\`/crm/orders\${qs(params)\`);
}`,
  ],
];

// Safer line-based injection: prepend demo check after each function open that calls apiRequest
const lines = s.split("\n");
const out = [];
for (let i = 0; i < lines.length; i++) {
  out.push(lines[i]);
  const line = lines[i];
  const next = lines[i + 1] ?? "";
  if (
    /^\s*return apiRequest/.test(next) ||
    /^\s*return downloadCsv/.test(next)
  ) {
    // Find function name looking backwards
    let fn = "";
    for (let j = out.length - 1; j >= 0; j--) {
      const m = out[j].match(/^export function (\w+)\(/);
      if (m) {
        fn = m[1];
        break;
      }
    }
    const map = {
      getDashboardOverview: "return demo.demoGetDashboardOverview();",
      listOrders: "return demo.demoListOrders(params);",
      getOrder: "return demo.demoGetOrder(orderId);",
      createOrder: "return demo.demoCreateOrder(body);",
      updateFulfilment: "return demo.demoUpdateFulfilment(orderId, body);",
      dispatchOrder: "return demo.demoDispatchOrder(orderId, body);",
      bulkReadyToPack: "return demo.demoBulkReadyToPack(orderIds);",
      exportOrders: "return demo.demoExportOrders();",
      listProducts: "return demo.demoListProducts(params);",
      suggestNextSku: "return demo.demoSuggestNextSku(productType);",
      getProduct: "return demo.demoGetProduct(sku);",
      exportProducts: "return demo.demoExportProducts();",
      listCustomers: "return demo.demoListCustomers(params);",
      createCustomer: "return demo.demoCreateCustomer(body);",
      patchCustomer: "return demo.demoPatchCustomer(id, body);",
      listInventory: "return demo.demoListInventory(lowStockOnly);",
      listMetalRates: "return demo.demoListMetalRates();",
      upsertMetalRate: "return demo.demoUpsertMetalRate(body);",
      seedMetalRates: "return demo.demoSeedMetalRates();",
      listCertificates: "return demo.demoListCertificates();",
      createCertificate: "return demo.demoCreateCertificate(body);",
      patchCertificate: "return demo.demoPatchCertificate(id, body);",
      listCategories: "return demo.demoListCategories();",
      createCategory: "return demo.demoCreateCategory(body);",
      patchCategory: "return demo.demoPatchCategory(id, body);",
      listEnquiries: "return demo.demoListEnquiries();",
      patchEnquiry: "return demo.demoPatchEnquiry(id, body);",
      getSettings: "return demo.demoGetSettings();",
      updateSettings: "return demo.demoUpdateSettings(body);",
      seedDemo: "return demo.demoSeedDemo();",
      previewProductPricing: "return demo.demoPreviewProductPricing(body);",
      createProductDraft: "return demo.demoCreateProductDraft(body);",
      getProductDraft: "return demo.demoGetProductDraft(id);",
      patchProductBasics: "return demo.demoPatchProductDraft(id, body);",
      patchProductDetails: "return demo.demoPatchProductDraft(id, body);",
      patchProductPricing: "return demo.demoPatchProductDraft(id, body);",
      patchProductMedia: "return demo.demoPatchProductDraft(id, body);",
      publishProductDraft: "return demo.demoPublishProductDraft(id);",
      listCatalogFilters: "return demo.demoListCatalogFilters(surface);",
      createCatalogFilter: "return demo.demoCreateCatalogFilter(body);",
      patchCatalogFilter: "return demo.demoPatchCatalogFilter(id, body);",
      addCatalogFilterOption: "return demo.demoAddCatalogFilterOption(id, body);",
      patchCatalogFilterOption: "return demo.demoPatchCatalogFilterOption(id, optionId, body);",
      seedCatalogFilters: "return demo.demoSeedCatalogFilters();",
      listLandingContent: "return demo.demoListLandingContent(page);",
      createLandingSection: "return demo.demoCreateLandingSection(body);",
      patchLandingSection: "return demo.demoPatchLandingSection(id, body);",
      getLandingSection: "return demo.demoGetLandingSection(id);",
      seedLandingContent: "return demo.demoSeedLandingContent();",
    };
    if (fn && map[fn] && !out[out.length - 1].includes("isCrmDemoMode")) {
      // Avoid double-inject if already patched for this function body
      const already = out.slice(-8).some((l) => l.includes("isCrmDemoMode"));
      if (!already) {
        out.push(`  if (isCrmDemoMode()) ${map[fn]}`);
      }
    }
  }
}

fs.writeFileSync(path, out.join("\n"));
console.log("Patched", path.pathname);