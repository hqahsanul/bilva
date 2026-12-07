import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

type StripeSessionResult = {
  sessionId: string;
  url: string;
};

function stripeConfigured() {
  return Boolean(env.STRIPE_SECRET_KEY?.trim());
}

/** Creates a Stripe Checkout session via REST (no SDK dependency). */
export async function createStripeCheckoutSession(opts: {
  amountCents: number;
  currency?: string;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
  customerEmail?: string;
  description: string;
}): Promise<StripeSessionResult> {
  const key = env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured");

  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", opts.successUrl);
  body.set("cancel_url", opts.cancelUrl);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", opts.currency ?? "usd");
  body.set("line_items[0][price_data][unit_amount]", String(opts.amountCents));
  body.set("line_items[0][price_data][product_data][name]", opts.description);
  if (opts.customerEmail) body.set("customer_email", opts.customerEmail);
  for (const [k, v] of Object.entries(opts.metadata)) {
    body.set(`metadata[${k}]`, v);
  }

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const json = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
  if (!res.ok) {
    logger.error("stripe checkout session failed", { status: res.status, error: json.error?.message });
    throw new Error(json.error?.message ?? "Stripe checkout failed");
  }
  if (!json.id || !json.url) throw new Error("Invalid Stripe session response");
  return { sessionId: json.id, url: json.url };
}

export function isStripeLive() {
  return env.PSP_ENABLED && stripeConfigured() && env.PSP_USE_STRIPE_CHECKOUT;
}

export function stripePublishableKey() {
  return env.STRIPE_PUBLISHABLE_KEY ?? null;
}
