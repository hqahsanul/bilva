import type { Metadata } from "next";
import LakshmiGoldCoinPage from "@/routes/lakshmi-gold-coin";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Lakshmi Gold Coin | Sri Bilva Jewels",
  description:
    "A 24K 999 Lakshmi gold coin. Choose weight and packaging, with documented authenticity from Bilva.",
};

export default async function Page() {
  const { pdp, pdpRelatedProducts, global } = await loadPageChrome("pdp-lakshmi-gold");
  return (
    <LakshmiGoldCoinPage
      nav={global.nav}
      footer={global.footer}
      pdp={pdp}
      relatedProducts={pdpRelatedProducts}
    />
  );
}
