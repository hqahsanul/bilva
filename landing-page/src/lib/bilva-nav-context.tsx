"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";
import type { BilvaSearchOverlayCms } from "@/lib/bilva-search-overlay-types";

export type BilvaGlobalCms = {
  nav: BilvaNavCmsPayload | null;
  searchOverlay: BilvaSearchOverlayCms | null;
};

const BilvaNavCmsContext = createContext<BilvaGlobalCms>({
  nav: null,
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
