import type { Metadata } from "next";
import FiveMukhiRudrakshaPage from "@/routes/five-mukhi-rudraksha";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Five Mukhi Rudraksha | Sri Bilva Jewels",
  description:
    "A natural five-mukhi Rudraksha — select size, form and threading, with documented authenticity insights from Bilva.",
};

export default async function Page() {
  const { pdp, pdpRelatedProducts, global } = await loadPageChrome("pdp-five-mukhi");
  return (
    <FiveMukhiRudrakshaPage
      nav={global.nav}
      footer={global.footer}
      pdp={pdp}
      relatedProducts={pdpRelatedProducts}
    />
  );
}
