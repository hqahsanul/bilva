import { Router } from "express";
import { Types } from "mongoose";
import type { Request, Response } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env, logger, PaymentCheckoutModel } from "../lib/index.js";
import { completePaymentCheckout } from "../lib/psp/complete-checkout.js";
import { mapDodoSubscriptionStatus } from "../lib/psp/dodo.js";
import {
  activateLinkmeSubscription,
  updateLinkmeSubscriptionFromWebhook,
} from "../lib/linkme/subscription.js";

import { verifyCashfreeWebhook } from "../lib/psp/cashfree.js";
import { WalletModel } from "../lib/models/wallet.model.js";
import { TransactionModel } from "../lib/models/transaction.model.js";
import { settleWalletTopupByReference } from "../lib/wallet/settle-topup.js";

export const paymentsWebhookRouter = Router();

function verifyStripeSignature(rawBody: Buffer, signatureHeader: string | undefined) {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return false;
  if (!signatureHeader) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k, v];
    }),
  );
  const timestamp = parts.t;
  const sig = parts.v1;
  if (!timestamp || !sig) return false;

  const payload = `${timestamp}.${rawBody.toString("utf8")}`;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  } catch {
    return false;
  }
}

paymentsWebhookRouter.post("/stripe", async (req: Request, res: Response) => {
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw)) {
    res.status(400).send("Expected raw body");
    return;
  }

  if (!verifyStripeSignature(raw, req.headers["stripe-signature"] as string | undefined)) {
    res.status(400).send("Invalid signature");
    return;
  }

  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(raw.toString("utf8")) as typeof event;
  } catch {
    res.status(400).send("Invalid JSON");
    return;
  }

  if (event.type === "checkout.session.completed") {
    const session = (event.data?.object ?? {}) as {
      id?: string;
      metadata?: { checkoutId?: string };
    };
    const checkoutId = session.metadata?.checkoutId;
    if (typeof checkoutId === "string") {
      try {
        await completePaymentCheckout(checkoutId);
      } catch (err) {
        logger.error("stripe webhook checkout complete failed", {
          checkoutId,
          err: (err as Error).message,
        });
      }
    } else if (typeof session.id === "string") {
      const doc = await PaymentCheckoutModel.findOne({ stripeSessionId: session.id });
      if (doc) {
        try {
          await completePaymentCheckout(doc.pub_id);
        } catch (err) {
          logger.error("stripe webhook checkout complete failed", {
            checkoutId: doc._id,
            err: (err as Error).message,
          });
        }
      }
    }
  }

  res.json({ received: true });
});

function verifyDodoSignature(rawBody: Buffer, signatureHeader: string | undefined) {
  const secret = env.DODO_WEBHOOK_SECRET;
  if (!secret) return env.NODE_ENV !== "production";
  if (!signatureHeader) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  } catch {
    return signatureHeader === expected;
  }
}

paymentsWebhookRouter.post("/dodo", async (req: Request, res: Response) => {
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw)) {
    res.status(400).send("Expected raw body");
    return;
  }

  const sig = (req.headers["webhook-signature"] ?? req.headers["x-dodo-signature"]) as string | undefined;
  if (!verifyDodoSignature(raw, sig)) {
    res.status(400).send("Invalid signature");
    return;
  }

  let event: { type?: string; data?: Record<string, unknown> };
  try {
    event = JSON.parse(raw.toString("utf8")) as typeof event;
  } catch {
    res.status(400).send("Invalid JSON");
    return;
  }

  const type = event.type ?? "";
  const data = event.data ?? {};
  const meta = (data.metadata ?? {}) as Record<string, string>;
  const razorpaySubscriptionId =
    (typeof data.subscription_id === "string" ? data.subscription_id : undefined) ??
    (typeof data.id === "string" ? data.id : undefined);

  try {
    if (
      type === "subscription.active" ||
      type === "subscription.renewed" ||
      type === "subscription.updated"
    ) {
      const mapped = mapDodoSubscriptionStatus(String(data.status ?? "active")) ?? "active";
      if (razorpaySubscriptionId) {
        const periodEnd =
          typeof data.next_billing_date === "string" ? new Date(data.next_billing_date) : undefined;
        if (meta.storeId && mapped === "active") {
          await activateLinkmeSubscription({
            storeId: new Types.ObjectId(meta.storeId),
            razorpaySubscriptionId,
            razorpayCustomerId: typeof data.customer_id === "string" ? data.customer_id : undefined,
            currentPeriodEnd: periodEnd,
          });
        } else {
          await updateLinkmeSubscriptionFromWebhook({
            razorpaySubscriptionId,
            status: mapped,
            currentPeriodEnd: periodEnd,
          });
        }
      }
    } else if (type === "subscription.cancelled" || type === "subscription.expired") {
      if (razorpaySubscriptionId) {
        await updateLinkmeSubscriptionFromWebhook({
          razorpaySubscriptionId,
          status: type === "subscription.cancelled" ? "cancelled" : "expired",
        });
      }
    }
  } catch (err) {
    logger.error("dodo webhook handler failed", { type, err: (err as Error).message });
  }

  res.json({ received: true });
});

function verifyRazorpayWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined) {
  const secret = env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_KEY_SECRET;
  if (!secret) return env.NODE_ENV !== "production";
  if (!signatureHeader) return false;
  const expected = createHmac("sha256", secret).update(rawBody.toString("utf8")).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  } catch {
    return signatureHeader === expected;
  }
}

paymentsWebhookRouter.post("/razorpay", async (req: Request, res: Response) => {
  console.log("razorpay webhook called");
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw)) {
    res.status(400).send("Expected raw body");
    return;
  }

  const sig = req.headers["x-razorpay-signature"] as string | undefined;
  if (!verifyRazorpayWebhookSignature(raw, sig)) {
    res.status(400).send("Invalid signature");
    return;
  }

  let event: { event?: string; payload?: any };
  try {
    event = JSON.parse(raw.toString("utf8"));
  } catch {
    res.status(400).send("Invalid JSON");
    return;
  }

  const eventType = event.event ?? "";
  const sub = event.payload?.subscription?.entity;
  const payment = event.payload?.payment?.entity;
  const order = event.payload?.order?.entity;
  const notes = {
    ...(order?.notes ?? {}),
    ...(payment?.notes ?? {}),
    ...(sub?.notes ?? {}),
  } as Record<string, string>;

  const razorpaySubscriptionId = typeof sub?.id === "string" ? sub.id : undefined;
  const razorpayCustomerId = typeof sub?.customer_id === "string" ? sub.customer_id : undefined;

  try {
    if (eventType === "payment.captured" || eventType === "order.paid") {
      const topupId = notes.topupId;
      if (topupId) {
        const settled = await settleWalletTopupByReference(topupId);
        if (settled) {
          logger.info("Razorpay wallet top-up settled via webhook", {
            topupId,
            amount: settled.amountUSD,
          });
        }
      }
    } else if (
      eventType === "subscription.charged" ||
      eventType === "subscription.authenticated" ||
      eventType === "subscription.activated" ||
      eventType === "subscription.updated"
    ) {
      if (razorpaySubscriptionId) {
        const periodEnd = sub.current_end ? new Date(sub.current_end * 1000) : undefined;

        if (notes.storeId) {
          await activateLinkmeSubscription({
            storeId: new Types.ObjectId(notes.storeId as string),
            razorpaySubscriptionId,
            razorpayCustomerId,
            currentPeriodEnd: periodEnd,
          });
        } else {
          await updateLinkmeSubscriptionFromWebhook({
            razorpaySubscriptionId,
            status: "active",
            currentPeriodEnd: periodEnd,
          });
        }
      }
    } else if (eventType === "subscription.cancelled" || eventType === "subscription.halted") {
      if (razorpaySubscriptionId) {
        await updateLinkmeSubscriptionFromWebhook({
          razorpaySubscriptionId,
          status: eventType === "subscription.cancelled" ? "cancelled" : "expired",
        });
      }
    }
  } catch (err) {
    logger.error("razorpay webhook handler failed", { type: eventType, err: (err as Error).message });
  }

  res.json({ received: true });
});

paymentsWebhookRouter.post("/cashfree", async (req: Request, res: Response) => {
  const raw = req.body as Buffer;
  if (!Buffer.isBuffer(raw)) {
    res.status(400).send("Expected raw body");
    return;
  }

  const sig = req.headers["x-webhook-signature"] as string | undefined;
  const timestamp = req.headers["x-webhook-timestamp"] as string | undefined;

  if (!sig || !timestamp || !verifyCashfreeWebhook(raw.toString("utf8"), sig, timestamp)) {
    if (env.NODE_ENV === "production") {
      res.status(400).send("Invalid signature");
      return;
    }
  }

  let event: { type?: string; data?: any };
  try {
    event = JSON.parse(raw.toString("utf8"));
  } catch {
    res.status(400).send("Invalid JSON");
    return;
  }

  const type = event.type ?? "";

  if (type === "PAYMENT_SUCCESS_WEBHOOK") {
    const orderId = event.data?.order?.order_id;
    if (orderId) {
      const transaction = await TransactionModel.findOne({ referenceId: orderId, status: "pending" });
      if (transaction) {
        transaction.status = "settled";
        await transaction.save();
        await WalletModel.findByIdAndUpdate(transaction.walletId, {
          $inc: { balanceUSD: transaction.amountUSD },
        });
        logger.info("Cashfree topup successful via webhook", { orderId, amount: transaction.amountUSD });
      }
    }
  }

  res.json({ received: true });
});
