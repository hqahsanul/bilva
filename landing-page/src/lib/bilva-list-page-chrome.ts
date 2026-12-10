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

export function catalogSearchText(card: CatalogProductCard) {
  return [
    card.metal,
    card.purity,
    card.productType,
    card.category,
    card.collectionName,
    card.weightG != null ? `${card.weightG} g` : "",
    ...(card.tags ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

export function budgetLabelMatches(price: number | null | undefined, label: string) {
  if (price == null) return false;
  const nums = label.replace(/,/g, "").match(/[\d.]+/g)?.map(Number) ?? [];
  if (!nums.length) return false;
  if (/under|below/i.test(label)) return price < (nums[0] ?? 0);
  if ((/above|over/i.test(label) || /& above/i.test(label)) && nums.length === 1) {
    return price >= (nums[0] ?? 0);
  }
  if (nums.length >= 2) {
    const low = Math.min(nums[0] ?? 0, nums[1] ?? 0);
    const high = Math.max(nums[0] ?? 0, nums[1] ?? 0);
    return price >= low && price <= high;
  }
  return false;
}

/** A selected filter matches a product when its facet list contains the label, the label appears in the product text, or a budget band covers the price. */
export function listingLabelMatches(
  label: string,
  product: {
    title: string;
    subtitle?: string;
    priceValue?: number | null;
    searchText?: string;
    facets?: Record<string, readonly string[] | undefined>;
  },
  groupId?: string,
) {
  const fromGroup = groupId ? (product.facets?.[groupId] ?? []) : [];
  if (fromGroup.includes(label)) return true;
  const blob = `${product.title} ${product.subtitle ?? ""} ${product.searchText ?? ""}`.toLowerCase();
  if (blob.includes(label.toLowerCase())) return true;
  if (groupId === "budget" || /₹/.test(label)) return budgetLabelMatches(product.priceValue, label);
  return false;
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
    priceValue: card.numericPrice,
    weightG: card.weightG ?? null,
    purity: card.purity,
    metal: card.metal,
    productType: card.productType,
    category: card.category,
    tags: card.tags,
  };
}

/** Live catalog wins, including an empty list. Shelf products are next. Static is only for an API failure. */
export function resolveListingProducts(
  catalog: CatalogProductCard[] | null | undefined,
  shelf: ProductShelfCms | null | undefined,
  staticProducts: GoldCollectionProduct[],
): GoldCollectionProduct[] {
  if (catalog) return catalog.map(catalogToGoldCollectionProduct);
  const fromShelf = shelfProductsToGoldCollection(shelf?.products);
  return fromShelf ?? staticProducts;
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
  catalog?: CatalogProductCard[] | null,
): MetalCollectionPageConfig {
  const hero = mergeHeroChrome(config.hero, chrome);
  return {
    ...config,
    hero,
    products: resolveListingProducts(catalog, shelf, config.products),
  };
}