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
  return {
    title: catalog?.title || input.cmsTitle || input.title,
    description: catalog?.subtitle || input.cmsDescription || input.description,
    unitPrice: catalog && catalog.numericPrice > 0 ? catalog.numericPrice : null,
    sku: catalog?.sku ?? null,
    imageSrc: catalog?.imageSrc,
    imageAlt: catalog?.imageAlt,
    href: catalog?.href,
    subtitle: catalog?.subtitle ?? "",
  };
}
