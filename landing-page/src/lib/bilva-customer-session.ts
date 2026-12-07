"use client";

import { apiBase } from "@/lib/bilva-api-base";

/**
 * Customer session for the landing site: mobile number + one-time code via the backend.
 * Tokens live in localStorage; the backend is the source of truth and revokes them on logout.
 */

const STORAGE_KEY = "bilwa_customer_session";

export type CustomerUser = {
  id: string;
  name: string;
  phone: string;
  role: string;
};

export type CustomerSession = {
  accessToken: string;
  refreshToken: string;
  user: CustomerUser;
};

export function getCustomerSession(): CustomerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerSession>;
    if (!parsed.accessToken || !parsed.refreshToken || !parsed.user) return null;
    return parsed as CustomerSession;
  } catch {
    return null;
  }
}

function saveCustomerSession(session: CustomerSession) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearCustomerSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

/** Reads the backend's error envelope (`{ error: { message } }`, or `{ message }` / `{ detail }`). */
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
    throw new Error("We could not reach the server. Please try again.");
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
    message?: string;
    detail?: string;
  };
  if (!res.ok) {
    throw new Error(
      data.error?.message || data.message || data.detail || "Something went wrong. Please try again.",
    );
  }
  return data as T;
}

/** Ask the backend to start a sign-in for this number (no SMS is sent yet). */
export async function startCustomerOtp(mobileDigits: string): Promise<{ maskedPhone: string }> {
  return postJson<{ ok: boolean; maskedPhone: string }>("/auth/customer/start", {
    phone: mobileDigits,
  });
}

/** Verify the code and store the session. Throws with the server's message when the code is wrong. */
export async function verifyCustomerOtp(mobileDigits: string, code: string): Promise<CustomerSession> {
  const data = await postJson<{
    access_token: string;
    refresh_token: string;
    user: CustomerUser;
  }>("/auth/customer/verify", { phone: mobileDigits, code });

  const session: CustomerSession = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    user: data.user,
  };
  saveCustomerSession(session);
  return session;
}

/**
 * Revoke the refresh token on the server, then always clear the local session,
 * even if the server call fails (for example, an expired access token).
 */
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
