"use client";

import { apiBase } from "@/lib/bilva-api-base";
import { CUSTOMER_SESSION_COOKIE } from "@/lib/bilva-auth-routes";

/**
 * Customer session for the landing site.
 * Tokens are written only after sign-in or sign-up returns them.
 * The backend revokes the refresh token on logout.
 */

const STORAGE_KEY = "bilva_customer_session";
export const CUSTOMER_SESSION_EVENT = "bilva-customer-session";

export type CustomerUser = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: string;
};

export type CustomerAuthChannel = "phone" | "email";

export type CustomerSession = {
  accessToken: string;
  refreshToken: string;
  user: CustomerUser;
};

export class CustomerApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getCustomerSession(): CustomerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerSession>;
    if (!parsed.accessToken || !parsed.refreshToken || !parsed.user?.id) return null;
    return parsed as CustomerSession;
  } catch {
    return null;
  }
}

function notifySessionChange() {
  window.dispatchEvent(new Event(CUSTOMER_SESSION_EVENT));
}

const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

function writeSessionCookie() {
  document.cookie = `${CUSTOMER_SESSION_COOKIE}=1; Path=/; Max-Age=${SESSION_MAX_AGE}; SameSite=Lax`;
}

function clearSessionCookie() {
  document.cookie = `${CUSTOMER_SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function saveCustomerSession(session: CustomerSession) {
  if (!session.accessToken || !session.refreshToken || !session.user?.id) {
    throw new Error("Sign-in did not complete.");
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  writeSessionCookie();
  notifySessionChange();
}

export function clearCustomerSession() {
  if (typeof window === "undefined") return;
  const id = getCustomerSession()?.user.id;
  for (const prefix of ["bilva-bag-v2:", "bilva-wishlist-v2:"])
    window.localStorage.removeItem(prefix + id);
  for (const key of Object.keys(sessionStorage))
    if (key.startsWith("bilva-checkout-")) sessionStorage.removeItem(key);
  window.localStorage.removeItem(STORAGE_KEY);
  clearSessionCookie();
  notifySessionChange();
}

async function readBody(res: Response): Promise<{
  error?: { message?: string };
  message?: string;
  detail?: string;
}> {
  if (res.status === 204) return {};
  return (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    message?: string;
    detail?: string;
  };
}

function errorMessage(
  data: { error?: { message?: string }; message?: string; detail?: string },
  fallback: string,
) {
  return data.error?.message || data.message || data.detail || fallback;
}

async function postJson<T>(path: string, body: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    throw new CustomerApiError("We could not reach the server. Please try again.", 0);
  }

  const data = await readBody(res);
  if (!res.ok) {
    throw new CustomerApiError(
      errorMessage(data, "Something went wrong. Please try again."),
      res.status,
    );
  }
  return data as T;
}

type TokenPayload = {
  access_token?: string;
  accessToken?: string;
  refresh_token?: string;
  refreshToken?: string;
  user?: Partial<CustomerUser>;
};

function sessionFromAuthPayload(data: TokenPayload): CustomerSession {
  const accessToken = data.access_token || data.accessToken;
  const refreshToken = data.refresh_token || data.refreshToken;
  const user = data.user;
  if (!accessToken || !refreshToken || !user?.id || !user.name) {
    throw new CustomerApiError("Sign-in did not complete.", 500);
  }
  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone ?? null,
      email: user.email ?? null,
      role: user.role || "shopper",
    },
  };
}

async function fetchMe(token: string): Promise<CustomerUser> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}/auth/customer/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new CustomerApiError("We could not reach the server. Please try again.", 0);
  }
  const data = (await readBody(res)) as TokenPayload["user"] & {
    error?: { message?: string };
    message?: string;
  };
  if (!res.ok) {
    throw new CustomerApiError(errorMessage(data, "Session expired."), res.status);
  }
  if (!data.id || !data.name) {
    throw new CustomerApiError("Session expired.", 401);
  }
  return {
    id: data.id,
    name: data.name,
    phone: data.phone ?? null,
    email: data.email ?? null,
    role: data.role || "shopper",
  };
}

export type CustomerOtpStart = {
  exists: boolean;
  channel: CustomerAuthChannel;
  delivery: "whatsapp" | "email" | "local" | "development";
  devCode?: string;
  maskedPhone?: string;
  maskedEmail?: string;
};

/** Ask whether this phone/email already has an account. Does not create a session. */
export async function startCustomerOtp(input: {
  channel: CustomerAuthChannel;
  phone?: string;
  email?: string;
}): Promise<CustomerOtpStart> {
  return postJson<CustomerOtpStart & { ok: boolean }>("/auth/customer/start", input);
}

/** Verify the code for an existing account and store the session. */
export async function verifyCustomerOtp(input: {
  channel: CustomerAuthChannel;
  phone?: string;
  email?: string;
  code: string;
}): Promise<CustomerSession> {
  const data = await postJson<TokenPayload>("/auth/customer/verify", input);
  const session = sessionFromAuthPayload(data);
  saveCustomerSession(session);
  return session;
}

/** Create an account after the code matches, then store the session. */
export async function signupCustomer(input: {
  channel: CustomerAuthChannel;
  phone?: string;
  email?: string;
  code: string;
  name: string;
}): Promise<CustomerSession> {
  const data = await postJson<TokenPayload>("/auth/customer/signup", input);
  const session = sessionFromAuthPayload(data);
  saveCustomerSession(session);
  return session;
}

/**
 * Confirm a stored session with the API. A failed or revoked token is removed.
 * A network failure keeps the last successful session.
 */
let restoring: Promise<CustomerSession | null> | null = null;
export function restoreCustomerSession() {
  return (restoring ??= restoreSession().finally(() => {
    restoring = null;
  }));
}
async function restoreSession(): Promise<CustomerSession | null> {
  const stored = getCustomerSession();
  if (!stored) {
    clearSessionCookie();
    return null;
  }

  try {
    const user = await fetchMe(stored.accessToken);
    const next = { ...stored, user };
    if (getCustomerSession()?.refreshToken !== stored.refreshToken) return getCustomerSession();
    saveCustomerSession(next);
    return next;
  } catch (err) {
    if (!(err instanceof CustomerApiError) || (err.status !== 401 && err.status !== 403)) {
      return stored;
    }
  }

  try {
    const refreshed = await postJson<TokenPayload>("/auth/refresh", {
      refresh_token: stored.refreshToken,
    });
    const accessToken = refreshed.access_token || refreshed.accessToken;
    const refreshToken = refreshed.refresh_token || refreshed.refreshToken;
    if (!accessToken || !refreshToken) throw new CustomerApiError("Session expired.", 401);
    const user = await fetchMe(accessToken);
    const next = { accessToken, refreshToken, user };
    if (getCustomerSession()?.refreshToken !== stored.refreshToken) return getCustomerSession();
    saveCustomerSession(next);
    return next;
  } catch {
    if (getCustomerSession()?.refreshToken !== stored.refreshToken) return getCustomerSession();
    clearCustomerSession();
    return null;
  }
}

/**
 * Revoke the refresh token on the server, then always clear the local session.
 */
export type CustomerOrderLine = {
  sku: string;
  name: string;
  subtitle: string;
  qty: number;
  lineTotalLabel: string;
};

export type CustomerOrder = {
  orderId: string;
  date: string;
  paymentStatus: string;
  paymentMode?: string;
  fulfilmentStatus: string;
  totalLabel: string;
  items: CustomerOrderLine[];
};

/** Orders for the signed-in shopper. Empty when signed out or when this account has none. */
export async function fetchCustomerOrders(offset = 0): Promise<CustomerOrder[] | null> {
  const session = getCustomerSession();
  if (!session) return [];
  try {
    const res = await fetch(`${apiBase()}/auth/customer/orders?offset=${offset}`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
    if (res.status === 401 || res.status === 403) return [];
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: CustomerOrder[] };
    return body.items ?? [];
  } catch {
    return null;
  }
}

export async function logoutCustomer(): Promise<void> {
  const session = getCustomerSession();
  try {
    if (session) {
      await postJson("/auth/logout", { refresh_token: session.refreshToken }, session.accessToken);
    }
  } catch {
    // Local sign-out still succeeds; the refresh token expires on its own.
  } finally {
    clearCustomerSession();
  }
}
