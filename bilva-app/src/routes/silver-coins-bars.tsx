"use client";

import { BilvaMetalCollectionPage } from "@/routes/metal-collection-page";
import { SILVER_METAL_PAGE_CONFIG } from "@/components/bilva/gold-collection/metal-collection-page-config";
import { mergeMetalCollectionConfig } from "@/lib/bilva-list-page-chrome";
import { formatInrRate } from "@/lib/bilva-landing-content";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function SilverCoinsBarsPage({
  chrome,
  shelf,
  catalog,
  nav,
  footer,
  spotRatePerGram,
}: BilvaCatalogPageProps) {
  const merged = mergeMetalCollectionConfig(SILVER_METAL_PAGE_CONFIG, chrome, shelf, catalog);
  const config = {
    ...merged,
    ticker: {
      ...merged.ticker,
      pricePerGram:
        spotRatePerGram != null && spotRatePerGram > 0
          ? `${formatInrRate(spotRatePerGram)} / g`
          : "Rate unavailable",
      badge: "Bilva metal rate",
      changeLabel: "",
    },
  };
  return (
    <BilvaMetalCollectionPage config={config} nav={nav} footer={footer} />
  );
}