import type { CatalogProductCard } from "@/lib/bilva-landing-content";
import type { BilvaFooterCmsPayload, BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import type {
  ListPageChromePayload,
  ProductShelfCms,
} from "@/lib/bilva-landing-chrome-server";

export type BilvaCatalogPageProps = {
  chrome?: ListPageChromePayload | null;
  shelf?: ProductShelfCms | null;
  catalog?: CatalogProductCard[] | null;
  /** Gram rate from GET /catalog/metal-rates. Null when that rate is missing. */
  spotRatePerGram?: number | null;
  nav?: BilvaNavCmsPayload | null;
  footer?: BilvaFooterCmsPayload | null;
};