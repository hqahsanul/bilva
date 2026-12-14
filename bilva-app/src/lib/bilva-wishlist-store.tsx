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

type WishlistContextValue = {
  items: BilvaWishlistEntry[];
  ready: boolean;
  has: (id: string) => boolean;
  add: (entry?: Partial<BilvaWishlistEntry> & { id?: string }) => void;
  remove: (id: string) => void;
  toggle: (entry?: Partial<BilvaWishlistEntry> & { id?: string }) => boolean;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function BilvaWishlistProvider({ children }: { children: ReactNode }) {
  const { items, setItems, ready } = useAccountItems(
    "wishlist",
    fetchAccountWishlist,
    saveAccountWishlist,
  );
  const has = useCallback((id: string) => items.some((item) => item.id === id), [items]);

  const add = useCallback(
    (entry?: Partial<BilvaWishlistEntry> & { id?: string }) => {
      if (!entry?.id || !isAccountSku(entry.id) || !entry.title || !entry.href || !entry.image) return;

      const next = { id:entry.id, title:entry.title, subtitle:entry.subtitle ?? "", href:entry.href, image:entry.image, alt:entry.alt ?? entry.title, price:entry.price };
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
      if (!entry?.id || !isAccountSku(entry.id) || !entry.title || !entry.href || !entry.image) return false;

      const next = { id:entry.id, title:entry.title, subtitle:entry.subtitle ?? "", href:entry.href, image:entry.image, alt:entry.alt ?? entry.title, price:entry.price };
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
