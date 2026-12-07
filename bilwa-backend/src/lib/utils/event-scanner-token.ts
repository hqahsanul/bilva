import { createHmac, timingSafeEqual } from "crypto";
import { env } from "../config/env.js";

const pepper = () => `${env.JWT_ACCESS_SECRET}:bilwa:event-scanner`;

export function hashEventScannerToken(plain: string): string {
  return createHmac("sha256", pepper()).update(plain.trim()).digest("hex");
}

export function verifyEventScannerToken(plain: string, storedHash: string): boolean {
  const candidate = hashEventScannerToken(plain);
  try {
    return timingSafeEqual(Buffer.from(candidate, "utf8"), Buffer.from(storedHash, "utf8"));
  } catch {
    return false;
  }
}
