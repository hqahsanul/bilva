import type { Metadata } from "next";
import RudrakshPage from "@/routes/rudraksh";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Rudraksh | Sri Bilva Jewels",
  description:
    "Explore thoughtfully chosen Bilva Rudraksh — sacred traditions, authentic character and meaningful pieces for everyday devotion.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("rudraksh");
  return (
    <RudrakshPage
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
    />
  );
}