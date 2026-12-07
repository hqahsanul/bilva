import type { Types } from "mongoose";
import { BrandModel, CreatorModel } from "../models/index.js";
import {
  LINKME_SUBSCRIPTION_STATUSES,
  LinkmeSubscriptionModel,
  type LinkmeSubscription,
  type LinkmeSubscriptionDoc,
} from "../models/linkme-subscription.model.js";
import { getLinkmePricingConfig, resolveLinkmePriceForOwner } from "./pricing.js";
import { env } from "../config/env.js";

export function isStoreFreeMode(): boolean {
  return (
    env.STORE_FREE_MODE ||
    env.STORE_SUBSCRIPTION_FREE ||
    process.env.STORE_FREE_MODE === "true" ||
    process.env.STORE_SUBSCRIPTION_FREE === "true"
  );
}

export async function resolveOwnerCountry(userId: Types.ObjectId, role: string): Promise<string | undefined> {
  if (role === "brand") {
    const brand = await BrandModel.findOne({ userId }).select("country").lean();
    return brand?.country ?? undefined;
  }
  const creator = await CreatorModel.findOne({ userId }).select("country").lean();
  return creator?.country ?? undefined;
}

/** Start or refresh trial expiry; create subscription row when store is first created. */
export async function ensureLinkmeSubscription(opts: {
  storeId: Types.ObjectId;
  userId: Types.ObjectId;
  role: string;
}): Promise<LinkmeSubscriptionDoc> {
  const existing = await LinkmeSubscriptionModel.findOne({ storeId: opts.storeId });
  if (existing) {
    await refreshSubscriptionStatus(existing);
    return existing;
  }

  const ownerCountry = await resolveOwnerCountry(opts.userId, opts.role);
  const { config, countryLabel, monthlyUSD, razorpayPlanId } = await resolveLinkmePriceForOwner(ownerCountry);
  const now = new Date();
  const trialEndsAt = new Date(now.getTime() + config.trialDays * 86_400_000);

  return LinkmeSubscriptionModel.create({
    storeId: opts.storeId,
    userId: opts.userId,
    status: "trialing",
    trialStartedAt: now,
    trialEndsAt,
    billingCountry: countryLabel,
    monthlyUSD,
    razorpayPlanId,
  });
}

export async function refreshSubscriptionStatus(sub: LinkmeSubscriptionDoc) {
  if (sub.status !== "trialing") return sub;
  if (sub.trialEndsAt > new Date()) return sub;
  sub.status = "expired";
  await sub.save();
  return sub;
}

export function hasLinkmeAccess(sub: Pick<LinkmeSubscription, "status" | "trialEndsAt">) {
  if (isStoreFreeMode()) return true;
  if (sub.status === "active" || sub.status === "past_due") return true;
  if (sub.status === "trialing" && sub.trialEndsAt > new Date()) return true;
  return false;
}

export function trialDaysRemaining(sub: Pick<LinkmeSubscription, "trialEndsAt">) {
  const ms = sub.trialEndsAt.getTime() - Date.now();
  if (ms <= 0) return 0;
  return Math.ceil(ms / 86_400_000);
}

export async function getLinkmeSubscriptionForStore(storeId: Types.ObjectId) {
  const sub = await LinkmeSubscriptionModel.findOne({ storeId });
  if (!sub) return null;
  return refreshSubscriptionStatus(sub);
}

export async function activateLinkmeSubscription(opts: {
  storeId: Types.ObjectId;
  razorpaySubscriptionId: string;
  razorpayCustomerId?: string;
  currentPeriodEnd?: Date;
}) {
  const sub = await LinkmeSubscriptionModel.findOne({ storeId: opts.storeId });
  if (!sub) return null;
  sub.status = "active";
  sub.razorpaySubscriptionId = opts.razorpaySubscriptionId;
  if (opts.razorpayCustomerId) sub.razorpayCustomerId = opts.razorpayCustomerId;
  if (opts.currentPeriodEnd) sub.currentPeriodEnd = opts.currentPeriodEnd;
  await sub.save();
  return sub;
}

export async function updateLinkmeSubscriptionFromWebhook(opts: {
  razorpaySubscriptionId: string;
  status: (typeof LINKME_SUBSCRIPTION_STATUSES)[number];
  currentPeriodEnd?: Date;
}) {
  const sub = await LinkmeSubscriptionModel.findOne({ razorpaySubscriptionId: opts.razorpaySubscriptionId });
  if (!sub) return null;
  sub.status = opts.status;
  if (opts.currentPeriodEnd) sub.currentPeriodEnd = opts.currentPeriodEnd;
  if (opts.status === "cancelled") sub.cancelledAt = new Date();
  await sub.save();
  return sub;
}

export function serializeLinkmeSubscription(sub: LinkmeSubscription) {
  const freeMode = isStoreFreeMode();
  const access = freeMode || hasLinkmeAccess(sub);
  return {
    id: sub.pub_id,
    storeId: sub.storeId,
    status: freeMode ? ("active" as const) : sub.status,
    trialStartedAt: sub.trialStartedAt?.toISOString(),
    trialEndsAt: sub.trialEndsAt?.toISOString(),
    currentPeriodEnd: sub.currentPeriodEnd?.toISOString(),
    billingCountry: sub.billingCountry,
    monthlyUSD: freeMode ? 0 : sub.monthlyUSD,
    trialDaysRemaining: trialDaysRemaining(sub),
    hasAccess: access,
    needsPayment: freeMode ? false : !access,
    freeMode,
    razorpaySubscriptionId: sub.razorpaySubscriptionId,
  };
}
