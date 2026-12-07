import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

const DODO_API_BASE = env.DODO_PAYMENTS_API_BASE;

export function isDodoLive() {
  return Boolean(env.DODO_PAYMENTS_API_KEY?.trim() && env.DODO_LINKME_PRODUCT_ID_DEFAULT?.trim());
}

type CheckoutSessionResult = {
  sessionId: string;
  checkoutUrl: string;
};

/** Create a Dodo Payments checkout session for Linkme subscription. */
export async function createDodoLinkmeCheckout(opts: {
  productId: string;
  customerEmail: string;
  customerName: string;
  returnUrl: string;
  metadata: Record<string, string>;
  trialPeriodDays?: number;
}): Promise<CheckoutSessionResult> {
  const key = env.DODO_PAYMENTS_API_KEY;
  if (!key) throw new Error("DODO_PAYMENTS_API_KEY is not configured");
  if (!opts.productId) throw new Error("Dodo product id is not configured");

  const body: Record<string, unknown> = {
    product_cart: [{ product_id: opts.productId, quantity: 1 }],
    customer: { email: opts.customerEmail, name: opts.customerName },
    return_url: opts.returnUrl,
    metadata: opts.metadata,
  };

  if (opts.trialPeriodDays && opts.trialPeriodDays > 0) {
    body.subscription_data = { trial_period_days: opts.trialPeriodDays };
  }

  const res = await fetch(`${DODO_API_BASE}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const json = (await res.json()) as {
    session_id?: string;
    checkout_url?: string;
    error?: { message?: string };
    message?: string;
  };

  if (!res.ok) {
    logger.error("dodo checkout session failed", {
      status: res.status,
      error: json.error?.message ?? json.message,
    });
    throw new Error(json.error?.message ?? json.message ?? "Dodo checkout failed");
  }

  const sessionId = json.session_id;
  const checkoutUrl = json.checkout_url;
  if (!sessionId || !checkoutUrl) throw new Error("Invalid Dodo checkout response");
  return { sessionId, checkoutUrl };
}

/** Map Dodo subscription webhook status to our enum. */
export function mapDodoSubscriptionStatus(raw?: string): "active" | "past_due" | "cancelled" | "expired" | null {
  const s = raw?.toLowerCase();
  if (!s) return null;
  if (s === "active" || s === "trialing") return "active";
  if (s === "on_hold" || s === "past_due") return "past_due";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "expired" || s === "failed") return "expired";
  return null;
}
