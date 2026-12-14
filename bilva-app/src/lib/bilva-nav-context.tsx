"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { BilvaFooterCmsPayload, BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import type { BilvaSearchOverlayCms } from "@/lib/bilva-search-overlay-types";

export type BilvaGlobalCms = {
  products: Pick<import("./bilva-landing-content").CatalogProductCard, "sku" | "title" | "href" | "price" | "subtitle" | "imageSrc" | "imageAlt" | "purity" | "metal" | "weightG" | "category" | "tags">[];
  categories: ReturnType<typeof import("./bilva-landing-content").categoryLinks>;
  nav: BilvaNavCmsPayload | null;
  footer: BilvaFooterCmsPayload | null;
  searchOverlay: BilvaSearchOverlayCms | null;
};

const BilvaNavCmsContext = createContext<BilvaGlobalCms>({
  products: [],
  categories: [],
  nav: null,
  footer: null,
  searchOverlay: null,
});

/** Site-wide chrome from the CRM, loaded once in the root layout. */
export function BilvaNavCmsProvider({
  value,
  children,
}: {
  value: BilvaGlobalCms;
  children: ReactNode;
}) {
  return <BilvaNavCmsContext.Provider value={value}>{children}</BilvaNavCmsContext.Provider>;
}

export const useBilvaGlobalCms = () => useContext(BilvaNavCmsContext);

/** @deprecated Prefer useBilvaGlobalCms().nav */
export const useBilvaNavCms = () => useContext(BilvaNavCmsContext).nav;

export function useCatalogSuggestions() {
  return useBilvaGlobalCms().products;
}
