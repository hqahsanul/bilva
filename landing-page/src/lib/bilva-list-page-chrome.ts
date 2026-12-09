import type { GoldCollectionProduct } from "@/components/bilva/gold-collection/gold-collection-products";
import type { MetalCollectionPageConfig } from "@/components/bilva/gold-collection/metal-collection-page-config";
import type { CatalogProductCard } from "@/lib/bilva-landing-content";
import type {
  ListPageChromePayload,
  ProductShelfCms,
} from "@/lib/bilva-landing-chrome-server";

export function mergeHeroChrome<T extends object>(
  base: T,
  chrome?: ListPageChromePayload | null,
): T {
  if (!chrome) return base;
  const patch: Record<string, string> = {};
  const eyebrow = chrome["eyebrow"];
  const title = chrome["title"];
  const subtitle = chrome["subtitle"];
  const heroImageSrc = chrome["heroImageSrc"];
  const heroImageAlt = chrome["heroImageAlt"];
  const defaultQuery = chrome["defaultQuery"];

  if (eyebrow) patch["eyebrow"] = eyebrow;
  if (title) {
    patch["title"] = title;
    if ("heading" in base) patch["heading"] = title;
  }
  if (subtitle) {
    patch["description"] = subtitle;
    patch["subtitle"] = subtitle;
    if ("lead" in base) patch["lead"] = subtitle;
  }
  if (heroImageSrc) {
    patch["heroImageSrc"] = heroImageSrc;
    if ("imageSrc" in base) patch["imageSrc"] = heroImageSrc;
  }
  if (heroImageAlt) {
    patch["heroImageAlt"] = heroImageAlt;
    if ("imageAlt" in base) patch["imageAlt"] = heroImageAlt;
  }
  if (defaultQuery && "defaultQuery" in base) {
    patch["defaultQuery"] = defaultQuery;
  }
  return { ...base, ...patch } as T;
}

export function catalogToGoldCollectionProduct(
  card: CatalogProductCard,
): GoldCollectionProduct {
  return {
    id: card.sku,
    title: card.title,
    subtitle: card.subtitle,
    price: card.price,
    image: card.imageSrc,
    alt: card.imageAlt,
    href: card.href,
  };
}

export function shelfProductsToGoldCollection(
  products?: CatalogProductCard[] | null,
): GoldCollectionProduct[] | null {
  if (products == null) return null;
  return products.map(catalogToGoldCollectionProduct);
}

export function mergeMetalCollectionConfig(
  config: MetalCollectionPageConfig,
  chrome?: ListPageChromePayload | null,
  shelf?: ProductShelfCms | null,
): MetalCollectionPageConfig {
  const hero = mergeHeroChrome(config.hero, chrome);
  // No CMS shelf → static catalogue. CMS shelf with products (even []) wins.
  // products omitted/undefined on shelf → treat as API failure / use static.
  const shelfProducts =
    shelf != null && shelf.products !== undefined
      ? shelfProductsToGoldCollection(shelf.products) ?? []
      : null;
  return {
    ...config,
    hero,
    products: shelfProducts ?? config.products,
  };
}