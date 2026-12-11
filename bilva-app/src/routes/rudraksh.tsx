"use client";

import { BilvaRudrakshPage } from "@/components/bilva/rudraksh/bilva-rudraksh-page";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function RudrakshPage(props: BilvaCatalogPageProps) {
  return <BilvaRudrakshPage {...props} />;
}