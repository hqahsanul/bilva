import Razorpay from "razorpay";
import { env } from "../config/env.js";
import crypto from "crypto";
import { ApiError } from "../errors/index.js";
import { logger } from "../logger/index.js";

let razorpayInstance: Razorpay | null = null;

export function getRazorpay(): Razorpay {
  if (razorpayInstance) return razorpayInstance;
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay credentials are not configured");
  }
  razorpayInstance = new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
  return razorpayInstance;
}

export function isRazorpayLive(): boolean {
  return Boolean(env.RAZORPAY_KEY_ID?.trim() && env.RAZORPAY_KEY_SECRET?.trim());
}

export async function createRazorpayOrder(opts: {
  amountCents: number;
  currency?: string;
  receiptId: string;
  notes?: Record<string, string>;
}) {
  const rzp = getRazorpay();
  const order = await rzp.orders.create({
    amount: opts.amountCents,
    currency: opts.currency ?? "USD",
    receipt: opts.receiptId,
    notes: opts.notes,
  });
  return {
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
  };
}

export async function createRazorpayMonthlyPlan(opts: {
  name: string;
  amountPaise: number;
  currency?: string;
  description?: string;
}) {
  const rzp = getRazorpay();
  try {
    const plan = await rzp.plans.create({
      period: "monthly",
      interval: 1,
      item: {
        name: opts.name.slice(0, 255),
        amount: opts.amountPaise,
        currency: opts.currency ?? "INR",
        description: opts.description?.slice(0, 255),
      },
    });
    return { planId: plan.id as string };
  } catch (err: any) {
    if (err.error?.description) {
      throw ApiError.businessRule(`Razorpay Error: ${err.error.description}`);
    }
    throw err;
  }
}

export async function createRazorpaySubscription(opts: {
  planId: string;
  totalCount: number;
  customerId?: string;
  notes?: Record<string, string>;
}) {
  const rzp = getRazorpay();

  try {
    const subscription = await rzp.subscriptions.create({
      plan_id: opts.planId,
      total_count: opts.totalCount,
      customer_notify: 1,
      notes: opts.notes,
    });
    return {
      subscriptionId: subscription.id,
      shortUrl: subscription.short_url,
    };
  } catch (err: any) {
    if (err.error?.description) {
      throw ApiError.businessRule(`Razorpay Error: ${err.error.description}`);
    }
    throw err;
  }
}

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
): boolean {
  if (!env.RAZORPAY_KEY_SECRET) return false;
  const body = orderId + "|" + paymentId;
  const expectedSignature = crypto
    .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(body.toString())
    .digest("hex");
  return expectedSignature === signature;
}

export function verifyRazorpayWebhook(
  body: string,
  signature: string,
  secret: string,
): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");
  return expectedSignature === signature;
}
