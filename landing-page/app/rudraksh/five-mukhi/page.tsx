import type { Metadata } from "next";
import FiveMukhiRudrakshaPage from "@/routes/five-mukhi-rudraksha";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";
import { fetchCatalogProducts } from "@/lib/bilva-landing-content";

export const metadata: Metadata = {
  title: "Five Mukhi Rudraksha | Sri Bilva Jewels",
  description:
    "A natural five-mukhi Rudraksha — select size, form and threading, with documented authenticity insights from Bilva.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ sku?: string | string[] }>;
}) {
  const params = await searchParams;
  const sku = (Array.isArray(params.sku) ? params.sku[0] : params.sku)?.trim();
  const [{ pdp, pdpRelatedProducts, global }, listed] = await Promise.all([
    loadPageChrome("pdp-five-mukhi"),
    sku ? fetchCatalogProducts([sku]) : Promise.resolve(null),
  ]);
  return (
    <FiveMukhiRudrakshaPage
      nav={global.nav}
      footer={global.footer}
      pdp={pdp}
      relatedProducts={pdpRelatedProducts}
      product={listed?.[0] ?? null}
    />
  );
}
