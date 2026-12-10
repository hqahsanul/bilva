"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaFiveMukhiHero } from "@/components/bilva/five-mukhi/bilva-five-mukhi-hero";
import { BilvaFiveMukhiPurchase } from "@/components/bilva/five-mukhi/bilva-five-mukhi-purchase";
import { BilvaFiveMukhiAuthenticity } from "@/components/bilva/five-mukhi/bilva-five-mukhi-authenticity";
import { BilvaFiveMukhiReviews } from "@/components/bilva/five-mukhi/bilva-five-mukhi-reviews";
import { BilvaFiveMukhiRelated } from "@/components/bilva/five-mukhi/bilva-five-mukhi-related";
import { BilvaFiveMukhiFaq } from "@/components/bilva/five-mukhi/bilva-five-mukhi-faq";
import type { BilvaPdpChromePageProps } from "@/lib/bilva-pdp-chrome-props";

export default function FiveMukhiRudrakshaPage({
  nav,
  footer,
  pdp,
  relatedProducts,
  product,
}: BilvaPdpChromePageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaFiveMukhiHero />
      <BilvaFiveMukhiPurchase
        catalog={product}
        cmsTitle={pdp?.productTitle}
        cmsDescription={pdp?.productDescription}
      />
      <BilvaFiveMukhiAuthenticity />
      <BilvaFiveMukhiReviews />
      <BilvaFiveMukhiRelated
        relatedTitle={pdp?.relatedTitle}
        products={relatedProducts ?? undefined}
      />
      <BilvaFiveMukhiFaq />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
