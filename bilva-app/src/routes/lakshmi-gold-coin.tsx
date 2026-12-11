"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaLakshmiGoldHero } from "@/components/bilva/lakshmi-gold/bilva-lakshmi-gold-hero";
import { BilvaLakshmiGoldSelection } from "@/components/bilva/lakshmi-gold/bilva-lakshmi-gold-selection";
import { BilvaLakshmiGoldAuthenticity } from "@/components/bilva/lakshmi-gold/bilva-lakshmi-gold-authenticity";
import { BilvaLakshmiGoldReviews } from "@/components/bilva/lakshmi-gold/bilva-lakshmi-gold-reviews";
import { BilvaLakshmiGoldRelated } from "@/components/bilva/lakshmi-gold/bilva-lakshmi-gold-related";
import type { BilvaPdpChromePageProps } from "@/lib/bilva-pdp-chrome-props";

export default function LakshmiGoldCoinPage({
  nav,
  footer,
  pdp,
  relatedProducts,
  product,
  ratePerGram,
}: BilvaPdpChromePageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaLakshmiGoldHero />
      <BilvaLakshmiGoldSelection
        catalog={product}
        cmsTitle={pdp?.productTitle}
        cmsDescription={pdp?.productDescription}
        ratePerGram={ratePerGram}
      />
      <BilvaLakshmiGoldAuthenticity />
      <BilvaLakshmiGoldReviews />
      <BilvaLakshmiGoldRelated
        relatedTitle={pdp?.relatedTitle}
        relatedEyebrow={pdp?.relatedEyebrow}
        relatedIntro={pdp?.relatedIntro}
        relatedExploreLabel={pdp?.relatedExploreLabel}
        relatedExploreHref={pdp?.relatedExploreHref}
        products={relatedProducts ?? undefined}
      />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
