"use client";

import type { ReactNode } from "react";
import { BilvaBagProvider } from "@/lib/bilva-bag-store";
import { BilvaToastProvider } from "@/lib/bilva-toast";
import { BilvaWishlistProvider } from "@/lib/bilva-wishlist-store";

export function BilvaProviders({ children }: { children: ReactNode }) {
  return (
    <BilvaWishlistProvider>
      <BilvaBagProvider>
        <BilvaToastProvider>{children}</BilvaToastProvider>
      </BilvaBagProvider>
    </BilvaWishlistProvider>
  );
}
