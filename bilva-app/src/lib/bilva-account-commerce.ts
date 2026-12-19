"use client";

import { apiBase } from "@/lib/bilva-api-base";
import { getCustomerSession, restoreCustomerSession } from "@/lib/bilva-customer-session";
import type { BilvaBagEntry } from "@/lib/bilva-bag-store";
import type { BilvaWishlistEntry } from "@/lib/bilva-wishlist-store";

export const CHECKOUT_ADDRESS_KEY = "bilva-checkout-address-v1";
export const CHECKOUT_IDEMPOTENCY_KEY = "bilva-checkout-idempotency-v1";
export const OFFER_CODE_KEY = "bilva-offer-code";
export const GIFT_NOTE_KEY = "bilva-gift-note";

export type GiftNote = { presentation: string; message: string; price: number };

export function readGiftNote(): GiftNote | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(sessionStorage.getItem(GIFT_NOTE_KEY) || "null") as GiftNote | null;
    if (!parsed?.presentation || !(parsed.price >= 0)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeGiftNote(note: GiftNote | null) {
  if (typeof window === "undefined") return;
  if (!note) sessionStorage.removeItem(GIFT_NOTE_KEY);
  else sessionStorage.setItem(GIFT_NOTE_KEY, JSON.stringify(note));
}
export const PAN_REQUIRED_ABOVE = 200_000;

export function readOfferCode() {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(OFFER_CODE_KEY) || "";
}

export function writeOfferCode(code: string) {
  if (typeof window === "undefined") return;
  if (code) sessionStorage.setItem(OFFER_CODE_KEY, code.trim().toUpperCase());
  else sessionStorage.removeItem(OFFER_CODE_KEY);
}

export function formatInr(value: number) {
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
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
  billingAddress?: string;
  sendUpdates?: boolean;
  fullName?: string;
  email?: string;
  phone?: string;
};

function authHeaders(idempotencyKey?: string) {
  const session = getCustomerSession();
  if (!session) return null;
  return {
    Authorization: `Bearer ${session.accessToken}`,
    "Content-Type": "application/json",
    ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
  };
}

function newKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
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
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: AccountLine[] };
    return (body.items ?? []).map(toBagEntry);
  } catch {
    return null;
  }
}

export async function saveAccountBag(items: BilvaBagEntry[]): Promise<void> {
  const payload = {
    items: items
      .filter((item) => isAccountSku(item.id))
      .map((item) => ({ sku: item.id, qty: item.quantity })),
  };
  const headers = authHeaders(newKey());
  if (!headers) return;
  const response = await fetch(`${apiBase()}/account/bag`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error("Could not sync your saved items. Check the quantities and try again.");
}

export async function fetchAccountWishlist(): Promise<BilvaWishlistEntry[] | null> {
  const headers = authHeaders();
  if (!headers) return [];
  try {
    const res = await fetch(`${apiBase()}/account/wishlist`, { headers, cache: "no-store" });
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: AccountLine[] };
    return (body.items ?? []).map(toWishlistEntry);
  } catch {
    return null;
  }
}

export async function saveAccountWishlist(items: BilvaWishlistEntry[]): Promise<void> {
  const payload = { skus: items.filter((item) => isAccountSku(item.id)).map((item) => item.id) };
  const headers = authHeaders(newKey());
  if (!headers) return;
  const response = await fetch(`${apiBase()}/account/wishlist`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error("Could not sync your saved items. Check the quantities and try again.");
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
  const res = await fetch(apiBase() + "/account/addresses", { headers, cache: "no-store" });
  if (!res.ok) throw new Error("Could not load saved addresses. Retry before saving.");
  return (await res.json()).items ?? [];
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
  const headers = authHeaders(newKey());
  if (!headers) return [];
  const res = await fetch(`${apiBase()}/account/addresses`, {
    method: "PUT",
    headers,
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      message?: string;
      error?: { message?: string };
    } | null;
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
    const raw = sessionStorage.getItem(CHECKOUT_ADDRESS_KEY + getCustomerSession()?.user.id);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AddressDraft;
    if (!parsed.shippingAddress || !/^\d{6}$/.test(parsed.pin)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCheckoutAddress(address: AddressDraft) {
  sessionStorage.setItem(
    CHECKOUT_ADDRESS_KEY + getCustomerSession()?.user.id,
    JSON.stringify(address),
  );
}

export function clearCheckoutIdempotencyKey() {
  sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY);
}

export type Quote = {
  total: number;
  merchandise?: number;
  discount?: number;
  coupon?: string | null;
  paymentMode: "manual" | "simulation";
  rateSource: string;
  lines: { sku: string; unitPrice: number; lineTotal: number; qty: number }[];
};

export type SupportTicket = {
  id: string;
  orderId: string;
  issueType: string;
  message: string;
  status: string;
  createdAt: string | null;
};

export type AccountInvoice = {
  id: string;
  invoiceNumber: string;
  orderId: string;
  total: string;
  gst: string;
  status: string;
};
export type Receipt = PlacedOrder & {
  totalAmount: number;
  notifications?: { title: string; body: string; createdAt: string }[];
  paymentMode: "manual" | "simulation";
  paymentMethod: string;
  createdAt: string;
  reservedUntil?: string;
  deliveryMode: string;
  recipient?: { name: string; phone: string; email: string };
  shippingAddress: string;
  billingAddress?: string;
  pin: string;
  trackingNumber?: string;
  courierName?: string;
  transactionRef?: string;
  returnRequestedAt?: string;
  packaging: number;
  insurance: number;
  items: {
    name: string;
    subtitle: string;
    sku: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
    image?: string;
    certificates?: { name: string; url: string }[];
  }[];
};

async function request<T>(path: string, body?: unknown, key?: string): Promise<T> {
  let headers = authHeaders(key);
  if (!headers) throw new Error("Please sign in to continue.");
  const owner = getCustomerSession()?.user.id;
  const send = () =>
    fetch(apiBase() + "/account/" + path, {
      headers: headers!,
      cache: "no-store",
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
    });
  let res = await send();
  if (res.status === 401 && (await restoreCustomerSession())?.user.id === owner) {
    headers = authHeaders(key);
    if (headers) res = await send();
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Could not load order.");
  return data;
}
export function quoteBag(items: BilvaBagEntry[], couponCode?: string, packaging?: number) {
  if (items.some((i) => !isAccountSku(i.id)))
    return Promise.reject(new Error("Remove sample pieces to check out."));
  return request<Quote>("quote", {
    items: items.map((i) => ({ sku: i.id, qty: i.quantity })),
    ...(couponCode ? { couponCode } : {}),
    ...(packaging ? { packaging } : {}),
  });
}

export function listSupportTickets() {
  return request<{ items: SupportTicket[] }>("support");
}

export function createSupportTicket(body: { issueType: string; message: string; orderId?: string }) {
  return request<SupportTicket>("support", body);
}

export function listAccountInvoices() {
  return request<{ items: AccountInvoice[] }>("invoices");
}

export type VaultView = {
  balanceGrams: number;
  buyRate: number;
  sellRate: number;
  spread: string;
  partner: string;
  purity: string;
  disclosure: string;
  transactions: { id: string; type: string; grams: number; amount: number; gst: number; createdAt: string }[];
};

export type RewardsView = {
  points: number;
  wallet: number;
  referralCode: string;
  panMask: string;
  kycStatus: string;
  pointRule: string;
};

export type PrintableInvoice = {
  invoiceNumber: string;
  orderId: string;
  customerName: string;
  taxableValue: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  total: number;
  status: string;
  irn: string;
  qrNote: string;
  emailStatus: string;
};

export function getVault() {
  return request<VaultView>("vault");
}
export function buyVault(amount: number) {
  return request<VaultView>("vault/buy", { amount });
}
export function sellVault(grams: number) {
  return request<VaultView>("vault/sell", { grams });
}
export function getRewards() {
  return request<RewardsView>("rewards");
}
export function submitPan(pan: string) {
  return request<RewardsView>("kyc", { pan });
}
export function redeemGiftCard(code: string) {
  return request<RewardsView>("gift-cards/redeem", { code });
}
export function getPrintableInvoice(orderId: string) {
  return request<PrintableInvoice>("invoices/" + encodeURIComponent(orderId));
}
export function getReceipt(id: string, action?: string) {
  return request<Receipt>(
    "orders/" + encodeURIComponent(id) + (action ? "/actions" : ""),
    action ? { action } : undefined,
  );
}
export async function placeAccountOrder(input: {
  quote: Quote;
  address: AddressDraft;
  paymentMethod: string;
  couponCode?: string;
  pan?: string;
  packaging?: number;
  customerNote?: string;
}) {
  const { quote, address } = input;
  const payload = {
    items: quote.lines.map((l) => ({ sku: l.sku, qty: l.qty, shownUnitPrice: l.unitPrice })),
    recipient: { name: address.fullName, phone: address.phone, email: address.email },
    pin: address.pin,
    shippingAddress: address.shippingAddress,
    shippingAddressLines: address.shippingAddressLines,
    billingAddress: address.billingAddress,
    sendUpdates: address.sendUpdates,
    termsAccepted: true,
    paymentMethod: quote.paymentMode === "manual" ? "manual" : input.paymentMethod,
    expectedTotal: quote.total,
    ...(input.couponCode ? { couponCode: input.couponCode } : {}),
    ...(input.pan ? { pan: input.pan } : {}),
    ...(input.packaging ? { packaging: input.packaging } : {}),
    ...(input.customerNote ? { customerNote: input.customerNote } : {}),
  };
  const fingerprint = JSON.stringify([getCustomerSession()?.user.id, payload]);
  const prior = JSON.parse(sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY) || "null");
  const key = prior?.fingerprint === fingerprint ? prior.key : newKey();
  sessionStorage.setItem(CHECKOUT_IDEMPOTENCY_KEY, JSON.stringify({ fingerprint, key }));
  return request<Receipt>("orders", payload, key);
}
