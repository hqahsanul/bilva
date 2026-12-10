import type { Metadata } from "next";
import SearchRoute from "@/routes/search";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Search Results | Sri Bilva Jewels",
  description:
    "Discover gold coins, silver coins, and spiritual valuables from Sri Bilva Jewels.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("search");
  return (
    <SearchRoute
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
    />
  );
}