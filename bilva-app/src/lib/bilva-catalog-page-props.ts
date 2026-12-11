import type { CatalogProductCard } from "@/lib/bilva-landing-content";
import type { BilvaFooterCmsPayload, BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import type {
  ListPageChromePayload,
  ProductShelfCms,
} from "@/lib/bilva-landing-chrome-server";

export type BilvaCatalogPageProps = {
  chrome?: ListPageChromePayload | null;
  shelf?: ProductShelfCms | null;
  /** null = catalog request failed (keep the static grid). An array, including empty, is the live listing. */
  catalog?: CatalogProductCard[] | null;
  /** Gram rate from GET /catalog/metal-rates. Null when that rate is missing. */
  spotRatePerGram?: number | null;
  nav?: BilvaNavCmsPayload | null;
  footer?: BilvaFooterCmsPayload | null;
};