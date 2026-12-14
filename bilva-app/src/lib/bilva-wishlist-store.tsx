"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { LAKSHMI_GOLD_COIN_PATH } from "@/lib/bilva-collection-routes";
import {
  fetchAccountWishlist,
  isAccountSku,
  saveAccountWishlist,
} from "@/lib/bilva-account-commerce";
import { useAccountItems } from "./use-account-items";

export type BilvaWishlistEntry = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  image: string;
  alt: string;
  price?: string;
};

/** Fallback static piece used when a heart is toggled with only an id. */
export const STATIC_WISHLIST_PRODUCT: BilvaWishlistEntry = {
  id: "static-heritage-gold-coin",
  title: "Heritage Gold Coin",
  subtitle: "24K (999) · 5 g",
  href: LAKSHMI_GOLD_COIN_PATH,
  image: "/images/bilva/bestseller-gold-coin-master.webp",
  alt: "Heritage Gold Coin 24K 5 g",
  price: "₹62,250",
};

type WishlistContextValue = {
  items: BilvaWishlistEntry[];
  ready: boolean;
  has: (id: string) => boolean;
  add: (entry?: Partial<BilvaWishlistEntry> & { id?: string }) => void;
  remove: (id: string) => void;
  toggle: (entry?: Partial<BilvaWishlistEntry> & { id?: string }) => boolean;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

function normalizeEntry(entry?: Partial<BilvaWishlistEntry> & { id?: string }): BilvaWishlistEntry {
  if (!entry?.id && !entry?.title) {
    return { ...STATIC_WISHLIST_PRODUCT };
  }
  return {
    id: entry.id ?? STATIC_WISHLIST_PRODUCT.id,
    title: entry.title ?? STATIC_WISHLIST_PRODUCT.title,
    subtitle: entry.subtitle ?? STATIC_WISHLIST_PRODUCT.subtitle,
    href: entry.href ?? STATIC_WISHLIST_PRODUCT.href,
    image: entry.image ?? STATIC_WISHLIST_PRODUCT.image,
    alt: entry.alt ?? entry.title ?? STATIC_WISHLIST_PRODUCT.alt,
    price: entry.price ?? STATIC_WISHLIST_PRODUCT.price,
  };
}

export function BilvaWishlistProvider({ children }: { children: ReactNode }) {
  const { items, setItems, ready } = useAccountItems(
    "wishlist",
    fetchAccountWishlist,
    saveAccountWishlist,
  );
  const has = useCallback((id: string) => items.some((item) => item.id === id), [items]);

  const add = useCallback(
    (entry?: Partial<BilvaWishlistEntry> & { id?: string }) => {
      const next = normalizeEntry(entry);
      setItems((current) => {
        if (current.some((item) => item.id === next.id)) return current;
        return [next, ...current];
      });
    },
    [setItems],
  );

  const remove = useCallback(
    (id: string) => {
      setItems((current) => current.filter((item) => item.id !== id));
    },
    [setItems],
  );

  const toggle = useCallback(
    (entry?: Partial<BilvaWishlistEntry> & { id?: string }) => {
      const next = normalizeEntry(entry);
      let added = false;
      setItems((current) => {
        const exists = current.some((item) => item.id === next.id);
        if (exists) {
          added = false;
          return current.filter((item) => item.id !== next.id);
        }
        added = true;
        return [next, ...current];
      });
      return added;
    },
    [setItems],
  );

  const value = useMemo(
    () => ({ items, ready, has, add, remove, toggle }),
    [items, ready, has, add, remove, toggle],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useBilvaWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useBilvaWishlist must be used within BilvaWishlistProvider");
  }
  return ctx;
}
