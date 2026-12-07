"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { BilvaNavCmsPayload } from "@/lib/bilva-landing-page-props";

const BilvaNavCmsContext = createContext<BilvaNavCmsPayload | null>(null);

/** Site-wide menu from the CRM, loaded once in the root layout. */
export function BilvaNavCmsProvider({
  value,
  children,
}: {
  value: BilvaNavCmsPayload | null;
  children: ReactNode;
}) {
  return <BilvaNavCmsContext.Provider value={value}>{children}</BilvaNavCmsContext.Provider>;
}

export const useBilvaNavCms = () => useContext(BilvaNavCmsContext);
