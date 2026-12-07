import type { Metadata } from "next";
import GoldCoinsBarsPage from "@/routes/gold-coins-bars";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Gold coins & bars | Sri Bilva Jewels",
  description:
    "Explore thoughtfully chosen Bilva gold coins and bars — purity, weight and design for gifting, celebration and keeping.",
};

export default async function Page() {
  const { chrome, shelf, global } = await loadPageChrome("gold-coins-and-bars");
  return (
    <GoldCoinsBarsPage
      chrome={chrome}
      shelf={shelf}
      nav={global.nav}
      footer={global.footer}
    />
  );
}