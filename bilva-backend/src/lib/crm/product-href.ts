/** Storefront path for a published catalog product card or bag line. */
export function productHref(input: {
  sku: string;
  productType?: string | null;
  collectionName?: string | null;
  category?: string | null;
  metal?: string | null;
  thumb?: string | null;
  tags?: string[] | null;
}) {
  const sku = encodeURIComponent(input.sku);
  const blob = [
    input.productType,
    input.collectionName,
    input.category,
    input.metal,
    input.thumb,
    ...(input.tags ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/\bsilver\b/.test(blob)) return `/gold-silver/lakshmi-silver-coin?sku=${sku}`;
  if (/rudrak/.test(blob)) return `/rudraksh/five-mukhi?sku=${sku}`;
  if (/gem|ruby|sapphire|emerald|hessonite|cat'?s eye/.test(blob) || input.thumb === "gem") {
    return `/gemstones?sku=${sku}`;
  }
  if (/corporate/.test(blob)) return `/corporate-gifting?sku=${sku}`;
  if (/\bgift/.test(blob) || input.thumb === "gift") return `/gifting?sku=${sku}`;
  if (/\bbar\b/.test(blob)) return `/gold-silver/gold-coins-and-bars?sku=${sku}`;
  if (/\bgold\b/.test(blob) || /\bcoin\b/.test(blob)) {
    return `/gold-silver/lakshmi-gold-coin?sku=${sku}`;
  }
  return `/gold-silver/gold-coins-and-bars?sku=${sku}`;
}
