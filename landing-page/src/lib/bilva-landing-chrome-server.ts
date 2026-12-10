import {
  fetchCatalogListing,
  fetchCatalogProducts,
  fetchLandingContent,
  sectionPayload,
  type CatalogProductCard,
} from "@/lib/bilva-landing-content";
import type {
  BilvaFooterCmsPayload,
  BilvaNavCmsPayload,
} from "@/lib/bilva-landing-page-props";

export type ListPageChromePayload = {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  heroImageSrc?: string;
  heroImageAlt?: string;
  defaultQuery?: string;
} & Record<string, unknown>;

export type RichPagePayload = {
  title?: string;
  subtitle?: string;
  heroImageSrc?: string;
  heroImageAlt?: string;
  blocks?: { heading?: string; body?: string }[];
} & Record<string, unknown>;

export type PdpChromePayload = {
  relatedTitle?: string;
  relatedEyebrow?: string;
  relatedIntro?: string;
  relatedExploreLabel?: string;
  relatedExploreHref?: string;
  productTitle?: string;
  productDescription?: string;
  relatedSkus?: string[];
} & Record<string, unknown>;

export type CommerceChromePayload = {
  title?: string;
  heading?: string;
  subtitle?: string;
  eyebrow?: string;
  crumbCurrent?: string;
  continue?: string;
  continueLabel?: string;
  continueHref?: string;
  summaryTitle?: string;
  checkout?: string;
  emptyMessage?: string;
  identifyTitle?: string;
  deliveryTitle?: string;
  reviewTitle?: string;
  heroImageSrc?: string;
  heroImageAlt?: string;
  cardHeading?: string;
  cardSubtitle?: string;
} & Record<string, unknown>;

export type FormChromePayload = {
  heading?: string;
  lead?: string;
  visualHeading?: string;
  visualSubtitle?: string;
  heroImageSrc?: string;
  heroImageAlt?: string;
  submitLabel?: string;
  caption?: string;
  consentText?: string;
  doneHeading?: string;
  requirementsPlaceholder?: string;
} & Record<string, unknown>;

export type ProductShelfCms = {
  title?: string;
  eyebrow?: string;
  subtitle?: string;
  viewAllLabel?: string;
  viewAllHref?: string;
  productSkus?: string[];
  products?: CatalogProductCard[];
};

export type BilvaGlobalChrome = {
  nav?: BilvaNavCmsPayload | null;
  footer?: BilvaFooterCmsPayload | null;
};

export async function loadGlobalChrome(): Promise<BilvaGlobalChrome> {
  const globalSections = await fetchLandingContent("global");
  return {
    nav: sectionPayload<BilvaNavCmsPayload>(globalSections, "nav"),
    footer: sectionPayload<BilvaFooterCmsPayload>(globalSections, "footer"),
  };
}

const PAGE_COLLECTION: Record<string, string> = {
  "gold-coins-and-bars": "gold",
  "silver-coins-and-bars": "silver",
  gifting: "gifting",
  "corporate-gifting": "corporate",
  gemstones: "gemstones",
  rudraksh: "rudraksh",
  "best-sellers": "best-sellers",
  "signature-collection": "signature",
  search: "search",
  "search-discover": "search",
};

export async function loadPageChrome(pageKey: string): Promise<{
  chrome: ListPageChromePayload | null;
  shelf: ProductShelfCms | null;
  catalog: CatalogProductCard[] | null;
  rich: RichPagePayload | null;
  pdp: PdpChromePayload | null;
  pdpRelatedProducts: CatalogProductCard[] | null;
  global: BilvaGlobalChrome;
}> {
  const collection = PAGE_COLLECTION[pageKey];
  const [sections, global, catalog] = await Promise.all([
    fetchLandingContent(pageKey),
    loadGlobalChrome(),
    collection ? fetchCatalogListing({ collection }) : Promise.resolve(null),
  ]);

  const chrome = sectionByTypeList<ListPageChromePayload>(sections, "list_page_chrome");

  const shelfRaw =
    sectionPayload<{ productSkus?: string[] } & Record<string, unknown>>(sections, "featured") ??
    sectionPayload<{ productSkus?: string[] } & Record<string, unknown>>(sections, "shelf") ??
    sectionByTypeList(sections, "product_shelf");

  let shelf: ProductShelfCms | null = null;
  if (shelfRaw) {
    const skus = (shelfRaw.productSkus ?? []).map((s) => String(s).trim()).filter(Boolean);
    if (!skus.length) {
      shelf = { ...shelfRaw, products: [] };
    } else {
      const products = await fetchCatalogProducts(skus);
      shelf = {
        ...shelfRaw,
        // undefined = catalog fetch failed → list pages keep static products
        products: products === null ? undefined : products,
      };
    }
  }

  const rich =
    sectionPayload<RichPagePayload>(sections, "body") ??
    sectionByTypeList(sections, "rich_page");

  const pdp = sectionByTypeList<PdpChromePayload>(sections, "pdp_chrome");

  let pdpRelatedProducts: CatalogProductCard[] | null = null;
  const relatedSkus = (pdp?.relatedSkus ?? [])
    .map((s) => String(s).trim())
    .filter(Boolean);
  if (relatedSkus.length) {
    pdpRelatedProducts = await fetchCatalogProducts(relatedSkus);
  }

  return { chrome, shelf, catalog, rich, pdp, pdpRelatedProducts, global };
}

export async function loadCommerceChrome(pageKey: string): Promise<{
  chrome: CommerceChromePayload | null;
  global: BilvaGlobalChrome;
}> {
  const [sections, global] = await Promise.all([
    fetchLandingContent(pageKey),
    loadGlobalChrome(),
  ]);
  const chrome =
    sectionPayload<CommerceChromePayload>(sections, "chrome") ??
    sectionByTypeList<CommerceChromePayload>(sections, "commerce_chrome");
  return { chrome, global };
}

export async function loadFormChrome(pageKey: string): Promise<{
  chrome: FormChromePayload | null;
  global: BilvaGlobalChrome;
}> {
  const [sections, global] = await Promise.all([
    fetchLandingContent(pageKey),
    loadGlobalChrome(),
  ]);
  const chrome =
    sectionPayload<FormChromePayload>(sections, "chrome") ??
    sectionByTypeList<FormChromePayload>(sections, "form_chrome");
  return { chrome, global };
}

function sectionByTypeList<T extends Record<string, unknown>>(
  sections: Awaited<ReturnType<typeof fetchLandingContent>>,
  type: string,
): T | null {
  if (!sections?.length) return null;
  const found = sections.find((s) => s.type === type && s.enabled);
  if (!found?.payload || typeof found.payload !== "object") return null;
  return found.payload as T;
}
