"use client";

import { BilvaMetalCollectionPage } from "@/routes/metal-collection-page";
import { SILVER_METAL_PAGE_CONFIG } from "@/components/bilva/gold-collection/metal-collection-page-config";
import { mergeMetalCollectionConfig } from "@/lib/bilva-list-page-chrome";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function SilverCoinsBarsPage({
  chrome,
  shelf,
  nav,
  footer,
}: BilvaCatalogPageProps) {
  const config = mergeMetalCollectionConfig(SILVER_METAL_PAGE_CONFIG, chrome, shelf);
  return (
    <BilvaMetalCollectionPage config={config} nav={nav} footer={footer} />
  );
}