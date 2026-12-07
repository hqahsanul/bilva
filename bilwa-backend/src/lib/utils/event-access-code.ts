import { createHmac, timingSafeEqual } from "crypto";
import { env } from "../config/env.js";

const pepper = () => `${env.JWT_ACCESS_SECRET}:bilwa:event-private-access`;

/** Deterministic hash for storing a private event gate code (never store plaintext). */
export function hashEventPrivateAccessCode(plain: string): string {
  return createHmac("sha256", pepper()).update(plain.trim()).digest("hex");
}

export function verifyEventPrivateAccessCode(
  plain: string,
  storedHash: string | undefined | null,
): boolean {
  if (!storedHash) return false;
  const candidate = hashEventPrivateAccessCode(plain);
  try {
    return timingSafeEqual(Buffer.from(candidate, "utf8"), Buffer.from(storedHash, "utf8"));
  } catch {
    return false;
  }
}
