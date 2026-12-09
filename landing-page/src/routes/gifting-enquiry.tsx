import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaCorporateEnquiryPage } from "@/components/bilva/corporate/bilva-corporate-enquiry-page";
import { GIFTING_ENQUIRY_SUBMITTED_PATH } from "@/lib/bilva-collection-routes";
import { loadFormChrome } from "@/lib/bilva-landing-chrome-server";

export default async function GiftingEnquiryRoute() {
  const { chrome, global } = await loadFormChrome("gifting-enquiry");
  return (
    <main className="bilva-page">
      <BilvaNavbar data={global.nav ?? undefined} />
      <BilvaCorporateEnquiryPage
        submittedHref={GIFTING_ENQUIRY_SUBMITTED_PATH}
        chrome={chrome}
      />
      <BilvaFooter showPreFooterCta={false} data={global.footer ?? undefined} />
    </main>
  );
}
