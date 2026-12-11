import type { Metadata } from "next";
import GiftingPage from "@/routes/gifting";
import { loadPageChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Premium Gifting | Sri Bilva Jewels",
  description:
    "Give something timeless — precious-metal gifts for milestones, celebrations and the people who matter. Explore Bilva premium gifting.",
};

export default async function Page() {
  const { chrome, shelf, catalog, global } = await loadPageChrome("gifting");
  return (
    <GiftingPage
      chrome={chrome}
      shelf={shelf}
      catalog={catalog}
      nav={global.nav}
      footer={global.footer}
    />
  );
}