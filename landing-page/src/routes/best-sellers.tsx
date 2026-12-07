"use client";

import { BilvaBestSellersPage } from "@/components/bilva/best-sellers/bilva-best-sellers-page";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function BestSellersRoute(props: BilvaCatalogPageProps) {
  return <BilvaBestSellersPage {...props} />;
}