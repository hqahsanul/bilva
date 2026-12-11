import type { Metadata } from "next";
import GemstonesPage from "@/routes/gemstones";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Gemstones | Sri Bilva Jewels",
  description:
    "Explore Bilva gemstones — emerald, ruby, sapphire and more, selected for colour, character and everyday significance.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("gemstones");
  return (
    <GemstonesPage
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
    />
  );
}