import type { CatalogProductCard } from "@/lib/bilva-landing-content";
import type { PdpChromePayload } from "@/lib/bilva-landing-chrome-server";
import type { BilvaShellCmsProps } from "@/lib/bilva-landing-page-props";

export type BilvaPdpChromePageProps = BilvaShellCmsProps & {
  pdp?: PdpChromePayload | null;
  relatedProducts?: CatalogProductCard[] | null;
  product?: CatalogProductCard | null;
  ratePerGram?: number | null;
};