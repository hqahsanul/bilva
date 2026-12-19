import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BilvaProductDetails } from "@/components/bilva/product/bilva-product-details";
import { loadGlobalChrome } from "@/lib/bilva-landing-chrome-server";
import {
  fetchCatalogListing,
  fetchCatalogProducts,
  fetchMetalRates,
  ratePerGram,
} from "@/lib/bilva-landing-content";
import { pieceName, productCollection, productDesignFamily } from "@/lib/bilva-product-design";

type PageProps = { params: Promise<{ sku: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { sku } = await params;
  const id = decodeURIComponent(sku);
  const rows = await fetchCatalogProducts([id]);
  const product = rows?.find((row) => row.sku === id);
  return {
    title: product ? `${product.title} | Sri Bilva Jewels` : "Product | Sri Bilva Jewels",
    description: product?.description || product?.subtitle || "Bilva product details.",
  };
}

export default async function Product({ params }: PageProps) {
  const { sku } = await params;
  const id = decodeURIComponent(sku);
  const rows = await fetchCatalogProducts([id]);
  if (!rows) throw new Error("Catalog temporarily unavailable");
  const product = rows.find((row) => row.sku === id);
  if (!product) notFound();

  const family = productDesignFamily(product);
  const collection = productCollection(product);
  const [global, listing, rates] = await Promise.all([
    loadGlobalChrome(),
    fetchCatalogListing({ collection }),
    family === "gold" || family === "silver" ? fetchMetalRates() : null,
  ]);
  const others = (listing ?? []).filter((item) => item.sku !== product.sku);
  const weights =
    product.weightG && (family === "gold" || family === "silver")
      ? others.filter(
          (item) =>
            pieceName(item.title) === pieceName(product.title) &&
            item.finish === product.finish &&
            item.purity === product.purity &&
            item.design === product.design &&
            item.weightG &&
            item.weightG !== product.weightG &&
            productDesignFamily(item) === family,
        )
      : [];
  const related = others.filter(
    (item) =>
      !weights.includes(item) &&
      item.title !== product.title &&
      !item.imageSrc.startsWith("https://example.com/"),
  );
  const purityHint = family === "silver" ? product.purity || "999" : product.purity || "24k";
  const rate = rates
    ? ratePerGram(rates, family === "silver" ? "Silver" : "Gold", purityHint)
    : null;

  return (
    <BilvaProductDetails
      key={product.sku}
      weights={weights}
      product={product}
      related={related.slice(0, family === "gold" ? 12 : 3)}
      alternatives={["coloured", "gemstones", "rudraksh"].includes(family) ? related : []}
      ratePerGram={rate}
      nav={global.nav}
      footer={global.footer}
    />
  );
}
