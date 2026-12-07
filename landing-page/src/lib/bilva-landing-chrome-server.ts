import {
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
  relatedSkus?: string[];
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

export async function loadPageChrome(pageKey: string): Promise<{
  chrome: ListPageChromePayload | null;
  shelf: ProductShelfCms | null;
  rich: RichPagePayload | null;
  pdp: PdpChromePayload | null;
  pdpRelatedProducts: CatalogProductCard[] | null;
  global: BilvaGlobalChrome;
}> {
  const [sections, global] = await Promise.all([
    fetchLandingContent(pageKey),
    loadGlobalChrome(),
  ]);

  const chrome = sectionByTypeList<ListPageChromePayload>(sections, "list_page_chrome");

  const shelfRaw =
    sectionPayload<{ productSkus?: string[] } & Record<string, unknown>>(sections, "featured") ??
    sectionPayload<{ productSkus?: string[] } & Record<string, unknown>>(sections, "shelf") ??
    sectionByTypeList(sections, "product_shelf");

  let shelf: ProductShelfCms | null = null;
  if (shelfRaw) {
    const skus = (shelfRaw.productSkus ?? []).map((s) => String(s).trim()).filter(Boolean);
    const products = skus.length ? await fetchCatalogProducts(skus) : null;
    shelf = {
      ...shelfRaw,
      products: products ?? undefined,
    };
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

  return { chrome, shelf, rich, pdp, pdpRelatedProducts, global };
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
