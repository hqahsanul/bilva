import type { Metadata } from "next";
import LakshmiSilverCoinPage from "@/routes/lakshmi-silver-coin";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Lakshmi Silver Coin | Sri Bilva Jewels",
  description:
    "A finely crafted 999 silver coin featuring Goddess Lakshmi. Choose weight and packaging, with documented authenticity from Bilva.",
};

export default async function Page() {
  const { pdp, pdpRelatedProducts, global } = await loadPageChrome("pdp-lakshmi-silver");
  return (
    <LakshmiSilverCoinPage
      nav={global.nav}
      footer={global.footer}
      pdp={pdp}
      relatedProducts={pdpRelatedProducts}
    />
  );
}
