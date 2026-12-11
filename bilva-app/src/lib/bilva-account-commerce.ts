"use client";

import { apiBase } from "@/lib/bilva-api-base";
import { getCustomerSession } from "@/lib/bilva-customer-session";
import type { BilvaBagEntry } from "@/lib/bilva-bag-store";
import type { BilvaWishlistEntry } from "@/lib/bilva-wishlist-store";

export const CHECKOUT_ADDRESS_KEY = "bilva-checkout-address-v1";
export const CHECKOUT_IDEMPOTENCY_KEY = "bilva-checkout-idempotency-v1";
export const CHECKOUT_RATE_NOTICE_KEY = "bilva-checkout-rate-notice-v1";
export const CHECKOUT_LAST_ORDER_KEY = "bilva-checkout-last-order-v1";

export function formatInr(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export type AccountLine = {
  sku: string;
  qty: number;
  title: string;
  subtitle: string;
  unitPrice: number;
  price: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
};

export type PlacedOrder = {
  orderId: string;
  paymentStatus: string;
  fulfilmentStatus: string;
  totalLabel: string;
  rateUpdated?: boolean;
  rateNotice?: string | null;
};

export type AddressDraft = {
  shippingAddress: string;
  shippingAddressLines: string[];
  pin: string;
  fullName?: string;
  email?: string;
  phone?: string;
};

export type LastOrderSnapshot = {
  orderId: string;
  totalLabel: string;
  rateNotice?: string | null;
  items: Array<{
    id: string;
    title: string;
    subtitle: string;
    quantity: number;
    lineTotal: number;
    image: string;
    alt: string;
  }>;
};

export function writeLastOrderSnapshot(snapshot: LastOrderSnapshot) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(CHECKOUT_LAST_ORDER_KEY, JSON.stringify(snapshot));
}

export function readLastOrderSnapshot(): LastOrderSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CHECKOUT_LAST_ORDER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastOrderSnapshot;
  } catch {
    return null;
  }
}

function authHeaders(idempotencyKey?: string) {
  const session = getCustomerSession();
  if (!session) return null;
  return {
    Authorization: `Bearer ${session.accessToken}`,
    "Content-Type": "application/json",
    ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
  };
}

/** Stable-enough key for retries. Avoids crypto.subtle (unavailable on plain HTTP). */
async function idempotencyKey(scope: string, payload: unknown) {
  const raw = `${scope}:${JSON.stringify(payload)}`;
  const subtle = globalThis.crypto?.subtle;
  if (subtle?.digest) {
    try {
      const digest = await subtle.digest("SHA-256", new TextEncoder().encode(raw));
      const hex = Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      return `${scope}-${hex.slice(0, 40)}`;
    } catch {
      // fall through — e.g. insecure context without SubtleCrypto
    }
  }
  // Stable FNV-1a hex (no random) so HTTP retries stay idempotent.
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let extended = "";
  let rolling = hash >>> 0;
  for (let i = 0; i < 5; i += 1) {
    rolling = Math.imul(rolling ^ (i + 1), 16777619) >>> 0;
    extended += rolling.toString(16).padStart(8, "0");
  }
  return `${scope}-${extended.slice(0, 40)}`;
}

/** Published CRM SKUs only — mock / sample ids stay browser-local. */
export function isAccountSku(id: string) {
  if (!id) return false;
  const lower = id.toLowerCase();
  if (lower.startsWith("static-")) return false;
  if (lower.startsWith("sample-")) return false;
  if (lower.startsWith("demo-")) return false;
  if (lower.startsWith("heritage-")) return false;
  if (lower.startsWith("mock-")) return false;
  return true;
}

function toBagEntry(line: AccountLine): BilvaBagEntry {
  return {
    id: line.sku,
    title: line.title,
    subtitle: line.subtitle,
    href: line.href,
    image: line.imageSrc,
    alt: line.imageAlt,
    price: line.price,
    unitPrice: line.unitPrice,
    quantity: line.qty,
  };
}

function toWishlistEntry(line: AccountLine): BilvaWishlistEntry {
  return {
    id: line.sku,
    title: line.title,
    subtitle: line.subtitle,
    href: line.href,
    image: line.imageSrc,
    alt: line.imageAlt,
    price: line.price,
  };
}

export async function fetchAccountBag(): Promise<BilvaBagEntry[] | null> {
  const headers = authHeaders();
  if (!headers) return [];
  try {
    const res = await fetch(`${apiBase()}/account/bag`, { headers, cache: "no-store" });
    if (res.status === 401 || res.status === 403) return [];
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: AccountLine[] };
    return (body.items ?? []).map(toBagEntry);
  } catch {
    return null;
  }
}

export async function saveAccountBag(items: BilvaBagEntry[]): Promise<void> {
  const payload = {
    items: items.filter((item) => isAccountSku(item.id)).map((item) => ({ sku: item.id, qty: item.quantity })),
  };
  const headers = authHeaders(await idempotencyKey("bag", payload));
  if (!headers) return;
  await fetch(`${apiBase()}/account/bag`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
}

export async function fetchAccountWishlist(): Promise<BilvaWishlistEntry[] | null> {
  const headers = authHeaders();
  if (!headers) return [];
  try {
    const res = await fetch(`${apiBase()}/account/wishlist`, { headers, cache: "no-store" });
    if (res.status === 401 || res.status === 403) return [];
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: AccountLine[] };
    return (body.items ?? []).map(toWishlistEntry);
  } catch {
    return null;
  }
}

export async function saveAccountWishlist(items: BilvaWishlistEntry[]): Promise<void> {
  const payload = { skus: items.filter((item) => isAccountSku(item.id)).map((item) => item.id) };
  const headers = authHeaders(await idempotencyKey("wish", payload));
  if (!headers) return;
  await fetch(`${apiBase()}/account/wishlist`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
}

export type SavedAccountAddress = {
  id: string;
  label: string;
  fullName: string;
  addressLine1: string;
  addressLine2: string;
  landmark: string;
  city: string;
  state: string;
  pin: string;
  phone: string;
  email: string;
  isDefault: boolean;
  lines: string[];
};

export async function fetchAccountAddresses(): Promise<SavedAccountAddress[]> {
  const headers = authHeaders();
  if (!headers) return [];
  try {
    const res = await fetch(`${apiBase()}/account/addresses`, { headers, cache: "no-store" });
    if (!res.ok) return [];
    const body = (await res.json()) as { items?: SavedAccountAddress[] };
    return body.items ?? [];
  } catch {
    return [];
  }
}

export async function saveAccountAddresses(
  items: Array<Omit<SavedAccountAddress, "lines" | "id"> & { id?: string }>,
): Promise<SavedAccountAddress[]> {
  const payload = {
    items: items.map((item) => ({
      id: item.id,
      label: item.label,
      fullName: item.fullName,
      addressLine1: item.addressLine1,
      addressLine2: item.addressLine2 || "",
      landmark: item.landmark || "",
      city: item.city,
      state: item.state,
      pin: item.pin,
      phone: item.phone || "",
      email: item.email || "",
      isDefault: Boolean(item.isDefault),
    })),
  };
  const headers = authHeaders(await idempotencyKey("addresses", payload));
  if (!headers) return [];
  const res = await fetch(`${apiBase()}/account/addresses`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
    throw new Error(body?.error?.message || body?.message || "Could not save addresses.");
  }
  const body = (await res.json()) as { items?: SavedAccountAddress[] };
  return body.items ?? [];
}

export async function deleteAccountAddress(addressId: string): Promise<void> {
  const headers = authHeaders();
  if (!headers) return;
  const res = await fetch(`${apiBase()}/account/addresses/${encodeURIComponent(addressId)}`, {
    method: "DELETE",
    headers,
    cache: "no-store",
  });
  if (!res.ok && res.status !== 404) {
    throw new Error("Could not remove that address.");
  }
}

export function readCheckoutAddress(): AddressDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CHECKOUT_ADDRESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AddressDraft;
    if (!parsed.shippingAddress || !/^\d{6}$/.test(parsed.pin)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCheckoutAddress(address: AddressDraft) {
  sessionStorage.setItem(CHECKOUT_ADDRESS_KEY, JSON.stringify(address));
}

export function checkoutIdempotencyKey() {
  const existing = sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY);
  if (existing) return existing;
  const key = crypto.randomUUID();
  sessionStorage.setItem(CHECKOUT_IDEMPOTENCY_KEY, key);
  return key;
}

export function clearCheckoutIdempotencyKey() {
  sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY);
}

export async function placeAccountOrder(input: {
  items: BilvaBagEntry[];
  address: AddressDraft;
  customerNote?: string;
}): Promise<PlacedOrder> {
  const payload = {
    items: input.items
      .filter((item) => isAccountSku(item.id))
      .map((item) => ({
        sku: item.id,
        qty: item.quantity,
        shownUnitPrice: item.unitPrice,
      })),
    shippingAddress: input.address.shippingAddress,
    shippingAddressLines: input.address.shippingAddressLines,
    pin: input.address.pin,
    customerNote: input.customerNote ?? "",
  };
  if (!payload.items.length) {
    throw new Error("Add a published piece before placing the order.");
  }
  const headers = authHeaders(checkoutIdempotencyKey());
  if (!headers) throw new Error("Sign in to place this order.");
  const res = await fetch(`${apiBase()}/account/orders`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as {
    message?: string;
    error?: { message?: string };
    orderId?: string;
  } | null;
  if (!res.ok) {
    throw new Error(body?.error?.message || body?.message || "The order could not be placed.");
  }
  const order = body as PlacedOrder;
  writeLastOrderSnapshot({
    orderId: order.orderId,
    totalLabel: order.totalLabel || formatInr(
      input.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    ),
    rateNotice: order.rateNotice ?? null,
    items: input.items.map((item) => ({
      id: item.id,
      title: item.title,
      subtitle: item.subtitle,
      quantity: item.quantity,
      lineTotal: item.unitPrice * item.quantity,
      image: item.image,
      alt: item.alt,
    })),
  });
  return order;
}
