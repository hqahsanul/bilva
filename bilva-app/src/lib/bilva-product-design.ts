import type { CatalogProductCard } from "@/lib/bilva-landing-content";
import { CONTACT_PATH } from "@/lib/bilva-collection-routes";

export function enquiry(product: CatalogProductCard, subject: string) {
  const message = `${subject} — ${product.title} (${product.sku})`;
  return CONTACT_PATH + "?productEnquiry=" + encodeURIComponent(message);
}

type Details = Pick<
  CatalogProductCard,
  "metal" | "productType" | "category" | "collectionName" | "title" | "tags"
>;

export function productDesignFamily(product: Details) {
  const identity = [product.productType, product.category, product.collectionName, product.title]
    .join(" ")
    .replace(/[_-]/g, " ");
  const classify = (label: string) => {
    if (/corporate/i.test(label)) return "corporate" as const;
    if (/rudrak|mukhi/i.test(label)) return "rudraksh" as const;
    if (/colou?r(?:ed)? stones?|tourmaline|emerald|ruby/i.test(label)) return "coloured" as const;
    if (/\bgem|\bstone|sapphire|topaz|amethyst|opal|garnet|peridot|diamond/i.test(label))
      return "gemstones" as const;
    if (/\bgift/i.test(label)) return "gifting" as const;
    if (/\bsilver\b/i.test(label)) return "silver" as const;
    if (/\bgold\b/i.test(label)) return "gold" as const;
    return undefined;
  };
  return (
    classify(identity) ?? classify([product.metal, ...(product.tags ?? [])].join(" ")) ?? "other"
  );
}

export function pieceName(title: string) {
  return title
    .replace(/\b\d+(?:\.\d+)?\s*(?:g|gm|grams?|ct|mm)\b/gi, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function stoneWeight(product: CatalogProductCard) {
  return [product.title, product.description, product.subtitle]
    .join(" ")
    .match(/\b\d+(?:\.\d+)?\s*(?:ct|carats?)\b/i)?.[0];
}

export function productCollection(product: Details) {
  const family = productDesignFamily(product);
  if (family === "coloured") return "gemstones";
  if (family === "other") return "signature";
  return family;
}
