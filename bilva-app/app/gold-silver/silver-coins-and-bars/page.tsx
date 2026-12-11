import type { Metadata } from "next";
import SilverCoinsBarsPage from "@/routes/silver-coins-bars";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";
import { fetchMetalRates, ratePerGram } from "@/lib/bilva-landing-content";

export const metadata: Metadata = {
  title: "Silver coins & bars | Sri Bilva Jewels",
  description:
    "Explore thoughtfully crafted Bilva silver coins and bars — 999 fine silver for gifting, collecting and meaningful beginnings.",
};

export default async function Page() {
  const [{ chrome, shelf, catalog, global }, rates] = await Promise.all([
    loadPageChrome("silver-coins-and-bars"),
    fetchMetalRates(),
  ]);
  return (
    <SilverCoinsBarsPage
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
      spotRatePerGram={ratePerGram(rates, "Silver", "999")}
    />
  );
}