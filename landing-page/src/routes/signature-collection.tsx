"use client";

import { BilvaSignatureCollectionPage } from "@/components/bilva/signature/bilva-signature-collection-page";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function SignatureCollectionRoute(props: BilvaCatalogPageProps) {
  return <BilvaSignatureCollectionPage {...props} />;
}