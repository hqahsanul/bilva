import type { Metadata } from "next";
import SignatureCollectionRoute from "@/routes/signature-collection";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Signature Collection | Sri Bilva Jewels",
  description:
    "Explore the Bilva Signature Collection — distinctive gold, silver and curated gift pieces for the moments that matter.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("signature-collection");
  return (
    <SignatureCollectionRoute
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
    />
  );
}