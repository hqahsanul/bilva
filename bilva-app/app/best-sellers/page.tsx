import type { Metadata } from "next";
import BestSellersRoute from "@/routes/best-sellers";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Best Sellers | Sri Bilva Jewels",
  description:
    "Explore Bilva best sellers — customer favourites across gold, silver and rudraksh from our retail collections.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("best-sellers");
  return (
    <BestSellersRoute
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
    />
  );
}