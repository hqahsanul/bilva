import type { Metadata } from "next";
import GoldCoinsBarsPage from "@/routes/gold-coins-bars";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";
import { fetchMetalRates, ratePerGram } from "@/lib/bilva-landing-content";

export const metadata: Metadata = {
  title: "Gold coins & bars | Sri Bilva Jewels",
  description:
    "Explore thoughtfully chosen Bilva gold coins and bars — purity, weight and design for gifting, celebration and keeping.",
};

export default async function Page() {
  const [{ chrome, shelf, catalog, global }, rates] = await Promise.all([
    loadPageChrome("gold-coins-and-bars"),
    fetchMetalRates(),
  ]);
  return (
    <GoldCoinsBarsPage
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
      spotRatePerGram={ratePerGram(rates, "Gold", "24k")}
    />
  );
}