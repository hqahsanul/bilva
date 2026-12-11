"use client";

import { BilvaGemstonesPage } from "@/components/bilva/gemstones/bilva-gemstones-page";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function GemstonesPage(props: BilvaCatalogPageProps) {
  return <BilvaGemstonesPage {...props} />;
}