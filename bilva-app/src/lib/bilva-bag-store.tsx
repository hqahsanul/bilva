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
  fetchAccountBag,
  isAccountSku,
  saveAccountBag,
} from "@/lib/bilva-account-commerce";
import { CUSTOMER_SESSION_EVENT } from "@/lib/bilva-customer-session";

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

const STORAGE_KEY = "bilva-bag-v1";

/** Fallback static piece used when Add to bag is triggered with minimal data. */
export const STATIC_BAG_PRODUCT: Omit<BilvaBagEntry, "quantity"> = {
  id: "static-heritage-gold-coin",
  title: "Heritage Gold Coin",
  subtitle: "24K (999) · 5 g",
  href: LAKSHMI_GOLD_COIN_PATH,
  image: "/images/bilva/bestseller-gold-coin-master.webp",
  alt: "Heritage Gold Coin 24K 5 g",
  price: "₹62,250",
  unitPrice: 62250,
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

function parsePrice(value?: string): number {
  if (!value) return STATIC_BAG_PRODUCT.unitPrice;
  const digits = value.replace(/[^\d]/g, "");
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? n : STATIC_BAG_PRODUCT.unitPrice;
}

function readStorage(): BilvaBagEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BilvaBagEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorage(items: BilvaBagEntry[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota / private mode
  }
}

function normalizeEntry(
  entry?: Partial<BilvaBagEntry> & { id?: string },
): Omit<BilvaBagEntry, "quantity"> {
  if (!entry?.id && !entry?.title) {
    return { ...STATIC_BAG_PRODUCT };
  }
  const price = entry.price ?? STATIC_BAG_PRODUCT.price;
  return {
    id: entry.id ?? STATIC_BAG_PRODUCT.id,
    title: entry.title ?? STATIC_BAG_PRODUCT.title,
    subtitle: entry.subtitle ?? STATIC_BAG_PRODUCT.subtitle,
    href: entry.href ?? STATIC_BAG_PRODUCT.href,
    image: entry.image ?? STATIC_BAG_PRODUCT.image,
    alt: entry.alt ?? entry.title ?? STATIC_BAG_PRODUCT.alt,
    price,
    unitPrice: entry.unitPrice ?? parsePrice(price),
  };
}

export function BilvaBagProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<BilvaBagEntry[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const mergeRemote = () => {
      const local = readStorage();
      void fetchAccountBag().then((remote) => {
        if (cancelled) return;
        if (remote === null) {
          setItems(local);
        } else if (remote.length) {
          const samples = local.filter((item) => !isAccountSku(item.id));
          const remoteIds = new Set(remote.map((item) => item.id));
          const localExtras = local.filter(
            (item) => isAccountSku(item.id) && !remoteIds.has(item.id),
          );
          setItems([...remote, ...localExtras, ...samples]);
        } else {
          setItems(local);
        }
        setReady(true);
      });
    };
    mergeRemote();
    const onSession = () => mergeRemote();
    window.addEventListener(CUSTOMER_SESSION_EVENT, onSession);
    return () => {
      cancelled = true;
      window.removeEventListener(CUSTOMER_SESSION_EVENT, onSession);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    writeStorage(items);
    if (!items.some((item) => isAccountSku(item.id)) && items.length) return;
    void saveAccountBag(items).catch(() => undefined);
  }, [items, ready]);

  const has = useCallback((id: string) => items.some((item) => item.id === id), [items]);

  const add = useCallback((entry?: Partial<BilvaBagEntry> & { id?: string }) => {
    const next = normalizeEntry(entry);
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
  }, []);

  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const setQuantity = useCallback((id: string, quantity: number) => {
    const nextQty = Math.max(1, quantity);
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, quantity: nextQty } : item)),
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const count = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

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
