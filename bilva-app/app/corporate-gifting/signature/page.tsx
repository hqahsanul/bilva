import type { Metadata } from "next";
import CorporateGiftingSignaturePage from "@/routes/corporate-gifting-signature";
import { loadFormChrome } from "@/lib/bilva-landing-chrome-server";

export const metadata: Metadata = {
  title: "Corporate Signature Collection | Sri Bilva Jewels",
  description:
    "Corporate Signature Collection — A curated range of precious metal gifts for recognition, partnerships and milestone occasions. Elegant, bespoke and distinctly Bilva.",
};

export default async function Page() {
  const { chrome, global } = await loadFormChrome("corporate-enquiry");
  return (
    <CorporateGiftingSignaturePage
      nav={global.nav}
      footer={global.footer}
      enquiryChrome={chrome}
    />
  );
}
