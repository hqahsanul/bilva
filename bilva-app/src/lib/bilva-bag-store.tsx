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
import { fetchAccountBag, isAccountSku, saveAccountBag } from "@/lib/bilva-account-commerce";
import { useAccountItems } from "./use-account-items";

export type BilvaBagEntry = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  image: string;
  alt: string;
  price?: string;
  unitPrice: number;
  quantity: number;
};

type BagContextValue = {
  items: BilvaBagEntry[];
  ready: boolean;
  count: number;
  has: (id: string) => boolean;
  add: (entry?: Partial<BilvaBagEntry> & { id?: string }) => void;
  remove: (id: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  clear: () => void;
};

const BagContext = createContext<BagContextValue | null>(null);

export function BilvaBagProvider({ children }: { children: ReactNode }) {
  const { items, setItems, ready } = useAccountItems("bag", fetchAccountBag, saveAccountBag);
  const has = useCallback((id: string) => items.some((item) => item.id === id), [items]);

  const add = useCallback(
    (entry?: Partial<BilvaBagEntry> & { id?: string }) => {
      if (!entry?.id || !isAccountSku(entry.id) || !entry.title || !entry.href || !entry.image) return;
      const unitPrice = entry.unitPrice ?? Number(entry.price?.replace(/[^\d.]/g, ""));
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) return;
      const next = { id:entry.id, title:entry.title, subtitle:entry.subtitle ?? "", href:entry.href, image:entry.image, alt:entry.alt ?? entry.title, price:entry.price, unitPrice };
      const qty = Math.min(20, Math.max(1, entry?.quantity ?? 1));
      setItems((current) => {
        const existing = current.find((item) => item.id === next.id);
        if (existing) {
          return current.map((item) =>
            item.id === next.id ? { ...item, quantity: Math.min(20, item.quantity + qty) } : item,
          );
        }
        return [{ ...next, quantity: qty }, ...current];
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

  const setQuantity = useCallback(
    (id: string, quantity: number) => {
      const nextQty = Math.min(20, Math.max(1, Math.floor(quantity)));
      setItems((current) =>
        current.map((item) => (item.id === id ? { ...item, quantity: nextQty } : item)),
      );
    },
    [setItems],
  );

  const clear = useCallback(() => setItems([]), [setItems]);

  const count = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);

  const value = useMemo(
    () => ({ items, ready, count, has, add, remove, setQuantity, clear }),
    [items, ready, count, has, add, remove, setQuantity, clear],
  );

  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export function useBilvaBag() {
  const ctx = useContext(BagContext);
  if (!ctx) {
    throw new Error("useBilvaBag must be used within BilvaBagProvider");
  }
  return ctx;
}
