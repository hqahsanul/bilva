"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaHero } from "@/components/bilva/bilva-hero";
import { BilvaMetalRates } from "@/components/bilva/bilva-metal-rates";
import { BilvaCollectionsSection } from "@/components/bilva/bilva-collections-section";
import { BilvaBestSellers } from "@/components/bilva/bilva-best-sellers";
import { BilvaSignatureCollection } from "@/components/bilva/bilva-signature-collection";
import { BilvaLegacySection } from "@/components/bilva/bilva-legacy-section";
import { BilvaSmallDenominations } from "@/components/bilva/bilva-small-denominations";
import { BilvaGiftingSection } from "@/components/bilva/bilva-gifting-section";
import { BilvaHowItWorksSection } from "@/components/bilva/bilva-how-it-works-section";
import { BilvaConfidenceSection } from "@/components/bilva/bilva-confidence-section";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

export type { BilvaLandingPageProps, BilvaNavCmsPayload, BilvaFooterCmsPayload } from "@/lib/bilva-landing-page-props";

export default function BilvaLandingPage({
  hero,
  metalRates,
  metalSpot,
  collections,
  bestSellers,
  signature,
  legacy,
  smallDenominations,
  gifting,
  howItWorks,
  confidence,
  nav,
  footer,
}: BilvaLandingPageProps) {
  return (
    <main className="bilva-page [&_[data-link-arrow]]:hidden">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaHero data={hero ?? undefined} />
      <BilvaMetalRates data={metalRates ?? undefined} spot={metalSpot ?? undefined} />
      <BilvaCollectionsSection data={collections ?? undefined} />
      <BilvaBestSellers data={bestSellers ?? undefined} />
      <BilvaSignatureCollection data={signature ?? undefined} />
      <BilvaLegacySection data={legacy ?? undefined} />
      <BilvaSmallDenominations data={smallDenominations ?? undefined} />
      <BilvaGiftingSection data={gifting ?? undefined} />
      <BilvaHowItWorksSection data={howItWorks ?? undefined} />
      <BilvaConfidenceSection data={confidence ?? undefined} />
      <BilvaFooter data={footer ?? undefined} />
    </main>
  );
}
