import type { Metadata } from "next";
import CorporateGiftingPage from "@/routes/corporate-gifting";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Corporate Gifting | Sri Bilva Jewels",
  description:
    "Recognition, beautifully given — distinctive precious-metal gifts for clients, teams and milestones. Explore Bilva corporate gifting.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("corporate-gifting");
  return (
    <CorporateGiftingPage
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
    />
  );
}