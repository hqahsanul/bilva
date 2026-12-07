"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaCorporateHero } from "@/components/bilva/corporate/bilva-corporate-hero";
import { BilvaCorporateConfigurator } from "@/components/bilva/corporate/bilva-corporate-configurator";
import { BilvaCorporateDocumentation } from "@/components/bilva/corporate/bilva-corporate-documentation";
import { BilvaCorporateReviews } from "@/components/bilva/corporate/bilva-corporate-reviews";
import { BilvaCorporateCollections } from "@/components/bilva/corporate/bilva-corporate-collections";
import { BilvaCorporateFaq } from "@/components/bilva/corporate/bilva-corporate-faq";

export default function CorporateGiftingSignaturePage() {
  const scrollToEnquiry = (_setName?: string) => {
    document.getElementById("enquiry")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <BilvaCorporateHero />
      <BilvaCorporateConfigurator embedEnquiry />
      <BilvaCorporateDocumentation />
      <BilvaCorporateReviews />
      <BilvaCorporateCollections onSelectSet={scrollToEnquiry} />
      <BilvaCorporateFaq />
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
