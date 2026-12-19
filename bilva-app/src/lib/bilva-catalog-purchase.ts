import type { CatalogProductCard } from "@/lib/bilva-landing-content";

/** Catalog price and name win. CMS copy is next. The designed page copy is the last resort. */
export function resolvePurchaseCopy(input: {
  catalog?: CatalogProductCard | null;
  cmsTitle?: string;
  cmsDescription?: string;
  title: string;
  description: string;
}) {
  const catalog = input.catalog;
  const story = catalog?.description?.trim();
  return {
    title: catalog?.title || input.cmsTitle || input.title,
    description: input.cmsDescription?.trim() || (story && story.length > 40 ? story : "") || input.description,
    unitPrice: catalog && catalog.numericPrice > 0 ? catalog.numericPrice : null,
    sku: catalog?.sku ?? null,
    imageSrc: catalog?.imageSrc,
    imageAlt: catalog?.imageAlt,
    href: catalog?.href,
    subtitle: catalog?.subtitle ?? "",
  };
}
