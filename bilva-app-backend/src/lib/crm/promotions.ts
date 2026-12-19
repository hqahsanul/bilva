import { ApiError } from "../errors/index.js";
import { BilvaOfferModel } from "../models/bilva-offer.model.js";
import { roundMoney } from "./product-pricing.js";

/** Cash-style high-value threshold used by the checkout PAN screen. */
export const PAN_REQUIRED_ABOVE = 200_000;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export function checkoutIdentity(total: number, pan?: string | null) {
  const required = total >= PAN_REQUIRED_ABOVE;
  if (!required) {
    return {
      required: false,
      label: "PAN not required",
      detail: "This order is under ₹2,00,000.",
    };
  }
  const value = (pan || "").trim().toUpperCase();
  if (!PAN.test(value)) {
    throw ApiError.badRequest("A valid PAN is required for orders of ₹2,00,000 or more.");
  }
  const mask = value.slice(0, 2) + "****" + value.slice(-2);
  return {
    required: true,
    label: "PAN verified",
    detail: `PAN ${mask} checked at checkout. The full number is not stored.`,
    panMask: mask,
  };
}

export async function offerDiscount(subtotal: number, code?: string | null) {
  const normalized = code?.trim().toUpperCase() ?? "";
  if (!normalized) return { code: null as string | null, discount: 0 };
  const offer = await BilvaOfferModel.findOne({ code: normalized }).lean();
  const now = Date.now();
  if (!offer?.active) throw ApiError.badRequest("That offer code is not active.");
  if (offer.startsAt && +new Date(offer.startsAt) > now) throw ApiError.badRequest("That offer has not started.");
  if (offer.endsAt && +new Date(offer.endsAt) <= now) throw ApiError.badRequest("That offer has ended.");
  if (subtotal < (offer.minSubtotal || 0)) throw ApiError.badRequest("This order is below the offer minimum.");
  const raw =
    offer.discountType === "amount" ? offer.discountValue : subtotal * ((offer.discountValue || 0) / 100);
  return { code: normalized, discount: roundMoney(Math.min(Math.max(subtotal, 0), Math.max(0, raw))) };
}
