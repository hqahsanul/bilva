"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaCorporateHero } from "@/components/bilva/corporate/bilva-corporate-hero";
import { BilvaCorporateConfigurator } from "@/components/bilva/corporate/bilva-corporate-configurator";
import { BilvaCorporateDocumentation } from "@/components/bilva/corporate/bilva-corporate-documentation";
import { BilvaCorporateReviews } from "@/components/bilva/corporate/bilva-corporate-reviews";
import { BilvaCorporateCollections } from "@/components/bilva/corporate/bilva-corporate-collections";
import { BilvaCorporateFaq } from "@/components/bilva/corporate/bilva-corporate-faq";
import type { FormChromePayload } from "@/lib/bilva-landing-chrome-server";
import type { BilvaShellCmsProps } from "@/lib/bilva-landing-page-props";

export default function CorporateGiftingSignaturePage({
  nav,
  footer,
  enquiryChrome,
}: BilvaShellCmsProps & { enquiryChrome?: FormChromePayload | null }) {
  const scrollToEnquiry = (_setName?: string) => {
    document.getElementById("enquiry")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaCorporateHero />
      <BilvaCorporateConfigurator embedEnquiry enquiryChrome={enquiryChrome} />
      <BilvaCorporateDocumentation />
      <BilvaCorporateReviews />
      <BilvaCorporateCollections onSelectSet={scrollToEnquiry} />
      <BilvaCorporateFaq />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
