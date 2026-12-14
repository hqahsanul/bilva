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
  return "/products/" + sku;
}
