import { createHash, randomBytes } from "node:crypto";

const INVITE_TTL_DAYS = 14;

export function generateAgencyInviteToken(): { token: string; hash: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  const hash = hashAgencyInviteToken(token);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
  return { token, hash, expiresAt };
}

export function hashAgencyInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function buildAgencyInviteUrl(token: string, publicAppUrl: string | undefined): string {
  const base = (publicAppUrl ?? "http://localhost:8080").replace(/\/$/, "");
  return `${base}/auth/agency-invite?token=${encodeURIComponent(token)}`;
}
