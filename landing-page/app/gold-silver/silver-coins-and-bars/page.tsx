import type { Metadata } from "next";
import SilverCoinsBarsPage from "@/routes/silver-coins-bars";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Silver coins & bars | Sri Bilva Jewels",
  description:
    "Explore thoughtfully crafted Bilva silver coins and bars — 999 fine silver for gifting, collecting and meaningful beginnings.",
};

export default async function Page() {
  const { chrome, shelf, global } = await loadPageChrome("silver-coins-and-bars");
  return (
    <SilverCoinsBarsPage
      chrome={chrome}
      shelf={shelf}
      nav={global.nav}
      footer={global.footer}
    />
  );
}