import type { Metadata } from "next";
import LakshmiSilverCoinPage from "@/routes/lakshmi-silver-coin";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";
import { fetchCatalogProducts, fetchMetalRates, ratePerGram } from "@/lib/bilva-landing-content";

export const metadata: Metadata = {
  title: "Lakshmi Silver Coin | Sri Bilva Jewels",
  description:
    "A finely crafted 999 silver coin featuring Goddess Lakshmi. Choose weight and packaging, with documented authenticity from Bilva.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ sku?: string | string[] }>;
}) {
  const params = await searchParams;
  const sku = (Array.isArray(params.sku) ? params.sku[0] : params.sku)?.trim();
  const [{ pdp, pdpRelatedProducts, global }, listed, rates] = await Promise.all([
    loadPageChrome("pdp-lakshmi-silver"),
    sku ? fetchCatalogProducts([sku]) : Promise.resolve(null),
    fetchMetalRates(),
  ]);
  return (
    <LakshmiSilverCoinPage
      nav={global.nav}
      footer={global.footer}
      pdp={pdp}
      relatedProducts={pdpRelatedProducts}
      product={listed?.[0] ?? null}
      ratePerGram={ratePerGram(rates, "Silver", "999")}
    />
  );
}
