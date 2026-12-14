import type { Metadata } from "next";
import SearchRoute from "@/routes/search";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Find something worth keeping | Sri Bilva Jewels",
  description:
    "Discover Bilva gold coins and precious pieces by metal, purity, weight, occasion, and price.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("search-discover");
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