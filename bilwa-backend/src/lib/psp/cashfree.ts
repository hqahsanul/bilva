import { env } from "../config/env.js";
import crypto from "crypto";
import { logger } from "../logger/index.js";

const CASHFREE_API_URL =
  env.CASHFREE_ENVIRONMENT === "PRODUCTION"
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";

export function isCashfreeLive(): boolean {
  return Boolean(env.CASHFREE_APP_ID?.trim() && env.CASHFREE_SECRET_KEY?.trim());
}

export async function createCashfreeOrder(opts: {
  orderId: string;
  orderAmount: number;
  orderCurrency?: string;
  customerDetails: {
    customerId: string;
    customerEmail: string;
    customerPhone: string;
    customerName?: string;
  };
  orderMeta?: {
    returnUrl?: string;
    notifyUrl?: string;
  };
  orderNote?: string;
}) {
  if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) {
    throw new Error("Cashfree credentials are not configured");
  }

  const payload = {
    order_id: opts.orderId,
    order_amount: opts.orderAmount,
    order_currency: opts.orderCurrency ?? "USD", // Note: Cashfree primarily uses INR, ensure account supports USD if used
    customer_details: {
      customer_id: opts.customerDetails.customerId,
      customer_email: opts.customerDetails.customerEmail,
      customer_phone: opts.customerDetails.customerPhone || "9999999999", // Provide dummy if not available
      customer_name: opts.customerDetails.customerName,
    },
    order_meta: {
      return_url: opts.orderMeta?.returnUrl,
      notify_url: opts.orderMeta?.notifyUrl,
    },
    order_note: opts.orderNote,
  };

  const res = await fetch(`${CASHFREE_API_URL}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": env.CASHFREE_APP_ID,
      "x-client-secret": env.CASHFREE_SECRET_KEY,
      "x-api-version": "2023-08-01",
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json() as any;
  if (!res.ok) {
    logger.error("Cashfree order creation failed", { status: res.status, response: json });
    throw new Error(json.message ?? "Cashfree order creation failed");
  }

  return {
    orderId: json.order_id,
    paymentSessionId: json.payment_session_id,
  };
}

export async function getCashfreeOrder(orderId: string) {
  if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) {
    throw new Error("Cashfree credentials are not configured");
  }

  const res = await fetch(`${CASHFREE_API_URL}/orders/${orderId}`, {
    method: "GET",
    headers: {
      "x-client-id": env.CASHFREE_APP_ID,
      "x-client-secret": env.CASHFREE_SECRET_KEY,
      "x-api-version": "2023-08-01",
    },
  });

  const json = await res.json() as any;
  if (!res.ok) {
    throw new Error(json.message ?? "Failed to fetch Cashfree order");
  }

  return json;
}

export function verifyCashfreeWebhook(
  rawBody: string,
  signature: string,
  timestamp: string,
): boolean {
  if (!env.CASHFREE_SECRET_KEY) return false;
  const payload = timestamp + rawBody;
  const expectedSignature = crypto
    .createHmac("sha256", env.CASHFREE_SECRET_KEY)
    .update(payload)
    .digest("base64");
  return expectedSignature === signature;
}
