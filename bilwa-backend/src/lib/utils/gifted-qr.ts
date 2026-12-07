import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { env } from "../config/env.js";

const pepper = () => `${env.JWT_ACCESS_SECRET}:bilwa:gifted-qr`;

export function generateGiftedCheckInCode(): string {
  return `gqr_${randomBytes(8).toString("hex")}`;
}

/** Compact signed payload for QR (brand scanner validates HMAC). */
export function buildGiftedQrPayload(applicationId: string, checkInCode: string): string {
  const sig = createHmac("sha256", pepper())
    .update(`${applicationId}:${checkInCode}`)
    .digest("base64url");
  return `${applicationId}.${checkInCode}.${sig}`;
}

export function verifyGiftedQrPayload(
  payload: string,
): { applicationId: string; checkInCode: string } | null {
  const parts = payload.trim().split(".");
  if (parts.length !== 3) return null;
  const [applicationId, checkInCode, sig] = parts;
  if (!applicationId?.startsWith("gfa_") || !checkInCode?.startsWith("gqr_") || !sig) return null;

  const expected = createHmac("sha256", pepper())
    .update(`${applicationId}:${checkInCode}`)
    .digest("base64url");

  try {
    const sb = Buffer.from(sig, "utf8");
    const eb = Buffer.from(expected, "utf8");
    if (sb.length !== eb.length) return null;
    if (!timingSafeEqual(sb, eb)) return null;
  } catch {
    return null;
  }

  return { applicationId, checkInCode };
}
