import type { BilvaFooterCmsPayload, BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import type {
  ListPageChromePayload,
  ProductShelfCms,
} from "@/lib/bilva-landing-chrome-server";

export type BilvaCatalogPageProps = {
  chrome?: ListPageChromePayload | null;
  shelf?: ProductShelfCms | null;
  nav?: BilvaNavCmsPayload | null;
  footer?: BilvaFooterCmsPayload | null;
};