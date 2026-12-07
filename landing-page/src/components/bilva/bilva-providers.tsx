"use client";

import type { ReactNode } from "react";
import { BilvaBagProvider } from "@/lib/bilva-bag-store";
import { CustomerSessionProvider } from "@/lib/bilva-customer-session-context";
import { BilvaToastProvider } from "@/lib/bilva-toast";
import { BilvaWishlistProvider } from "@/lib/bilva-wishlist-store";

export function BilvaProviders({ children }: { children: ReactNode }) {
  return (
    <CustomerSessionProvider>
      <BilvaWishlistProvider>
        <BilvaBagProvider>
          <BilvaToastProvider>{children}</BilvaToastProvider>
        </BilvaBagProvider>
      </BilvaWishlistProvider>
    </CustomerSessionProvider>
  );
}
