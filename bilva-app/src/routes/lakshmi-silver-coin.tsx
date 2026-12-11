"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaLakshmiSilverHero } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-hero";
import { BilvaLakshmiSilverPurchase } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-purchase";
import { BilvaLakshmiSilverAuthenticity } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-authenticity";
import { BilvaLakshmiSilverReviews } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-reviews";
import { BilvaLakshmiSilverRelated } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-related";
import { BilvaLakshmiSilverFaq } from "@/components/bilva/lakshmi-silver/bilva-lakshmi-silver-faq";
import type { BilvaPdpChromePageProps } from "@/lib/bilva-pdp-chrome-props";

export default function LakshmiSilverCoinPage({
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
      <BilvaLakshmiSilverHero />
      <BilvaLakshmiSilverPurchase
        catalog={product}
        cmsTitle={pdp?.productTitle}
        cmsDescription={pdp?.productDescription}
        ratePerGram={ratePerGram}
      />
      <BilvaLakshmiSilverAuthenticity />
      <BilvaLakshmiSilverReviews />
      <BilvaLakshmiSilverRelated
        relatedTitle={pdp?.relatedTitle}
        relatedEyebrow={pdp?.relatedEyebrow}
        products={relatedProducts ?? undefined}
      />
      <BilvaLakshmiSilverFaq />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
