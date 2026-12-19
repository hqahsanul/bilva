import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LakshmiGoldCoinPage from "@/routes/lakshmi-gold-coin";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";
import { fetchCatalogProducts, fetchMetalRates, ratePerGram } from "@/lib/bilva-landing-content";

export const metadata: Metadata = {
  title: "Lakshmi Gold Coin | Sri Bilva Jewels",
  description:
    "A 24K 999 Lakshmi gold coin. Choose weight and packaging, with documented authenticity from Bilva.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ sku?: string | string[] }>;
}) {
  const params = await searchParams;
  const sku = (Array.isArray(params.sku) ? params.sku[0] : params.sku)?.trim();
  const [{ pdp, pdpRelatedProducts, global }, listed, rates] = await Promise.all([
    loadPageChrome("pdp-lakshmi-gold"),
    fetchCatalogProducts(sku ? [sku] : ["BLW-GLD-LAK-5", "BLW-HOME-GC"]),
    fetchMetalRates(),
  ]);
  const selected = listed?.find(item => item.sku === (sku || "BLW-GLD-LAK-5"));
  if (selected) redirect("/products/" + encodeURIComponent(selected.sku));
  return (
    <LakshmiGoldCoinPage
      nav={global.nav}
      footer={global.footer}
      pdp={pdp}
      relatedProducts={pdpRelatedProducts}
      product={listed?.[0] ?? null}
      ratePerGram={ratePerGram(rates, "Gold", "24k")}
    />
  );
}
