import { createHmac, timingSafeEqual } from "crypto";
import { env } from "../config/env.js";

const pepper = () => `${env.JWT_ACCESS_SECRET}:bilwa:ticket-qr`;

export const TICKET_QR_PERIOD_SECONDS = 30;
const PERIOD_MS = TICKET_QR_PERIOD_SECONDS * 1000;

function hmac(data: string): string {
  return createHmac("sha256", pepper()).update(data).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  try {
    const sb = Buffer.from(a, "utf8");
    const eb = Buffer.from(b, "utf8");
    if (sb.length !== eb.length) return false;
    return timingSafeEqual(sb, eb);
  } catch {
    return false;
  }
}

export function ticketQrWindow(atMs = Date.now()): number {
  return Math.floor(atMs / PERIOD_MS);
}

export function remainingMsInQrWindow(atMs = Date.now()): number {
  const rem = PERIOD_MS - (atMs % PERIOD_MS);
  return rem === 0 ? PERIOD_MS : rem;
}

/** Compact signed payload for QR (scanner validates HMAC later). */
export function buildTicketQrPayload(ticketId: string, checkInCode: string): string {
  const sig = hmac(`${ticketId}:${checkInCode}`);
  return `${ticketId}.${checkInCode}.${sig}`;
}

/** Time-based payload — valid for the current 30s window (scanner also accepts ±1). */
export function buildRotatingTicketQrPayload(ticketId: string, checkInCode: string, atMs = Date.now()): string {
  const window = ticketQrWindow(atMs);
  const sig = hmac(`rot1:${ticketId}:${checkInCode}:${window}`);
  return `tv1.${ticketId}.${window}.${sig}`;
}

export type VerifiedStaticTicketQr = { kind: "static"; ticketId: string; checkInCode: string };
export type VerifiedRotatingTicketQr = { kind: "rotating"; ticketId: string; window: number; sig: string };

export function verifyTicketQrPayload(payload: string): VerifiedStaticTicketQr | VerifiedRotatingTicketQr | null {
  const parts = payload.trim().split(".");
  if (parts[0] === "tv1" && parts.length === 4) {
    const ticketId = parts[1];
    const window = Number(parts[2]);
    const sig = parts[3];
    if (!ticketId?.startsWith("tix_") || !sig || !Number.isInteger(window) || window < 0) return null;
    return { kind: "rotating", ticketId, window, sig };
  }
  if (parts.length !== 3) return null;
  const [ticketId, checkInCode, sig] = parts;
  if (!ticketId?.startsWith("tix_") || !checkInCode || !sig) return null;
  const expected = hmac(`${ticketId}:${checkInCode}`);
  if (!safeEqual(sig, expected)) return null;
  return { kind: "static", ticketId, checkInCode };
}

/** Checked-in pass QR is a URL: https://…/pass/tix_…?v=token */
export function parseCheckedInPassQr(raw: string): { ticketId: string; token: string } | null {
  const s = raw.trim();
  const fromPathAndSearch = (path: string, search: string) => {
    const m = path.match(/\/pass\/(tix_[A-Za-z0-9]+)/i);
    if (!m?.[1]) return null;
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    const v = params.get("v");
    if (!v) return null;
    return { ticketId: m[1], token: v };
  };
  try {
    const url = s.includes("://") ? new URL(s) : new URL(s, "https://bilwa.local");
    const parsed = fromPathAndSearch(url.pathname, url.search);
    if (parsed) return parsed;
  } catch {
    /* fall through */
  }
  const loose = s.match(/pass\/(tix_[A-Za-z0-9]+)[^?\s]*\?[^#]*[?&]?v=([A-Za-z0-9_-]+)/i);
  if (loose?.[1] && loose[2]) return { ticketId: loose[1], token: loose[2] };
  return null;
}

export function rotatingTicketQrMatches(
  ticketId: string,
  checkInCode: string,
  window: number,
  sig: string,
  atMs = Date.now(),
): boolean {
  const nowW = ticketQrWindow(atMs);
  if (Math.abs(window - nowW) > 1) return false;
  const expected = hmac(`rot1:${ticketId}:${checkInCode}:${window}`);
  return safeEqual(sig, expected);
}

/** Signed token so a checked-in pass URL cannot be guessed from ticket id alone. */
export function buildCheckedInPassViewToken(ticketId: string): string {
  return hmac(`passview:${ticketId}`).slice(0, 22);
}

export function verifyCheckedInPassViewToken(ticketId: string, token: string): boolean {
  if (!ticketId.startsWith("tix_") || !token) return false;
  return safeEqual(token, buildCheckedInPassViewToken(ticketId));
}
