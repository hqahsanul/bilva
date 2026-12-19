import { Router } from "express";
import { z } from "zod";
import { asyncHandler, rateLimit, validate, BilvaOfferModel } from "../lib/index.js";
import { offerDiscount } from "../lib/crm/promotions.js";

export const offersPublicRouter = Router();

offersPublicRouter.use(rateLimit({ bucket: "public-offers", windowSeconds: 60, max: 60 }));

offersPublicRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const now = Date.now();
    const items = (await BilvaOfferModel.find({ active: true }).sort({ createdAt: -1 }).lean()).filter(
      (offer) =>
        (!offer.startsAt || +new Date(offer.startsAt) <= now) &&
        (!offer.endsAt || +new Date(offer.endsAt) > now),
    );
    res.json({
      items: items.map((offer) => ({
        code: offer.code,
        title: offer.title,
        detail: offer.detail,
        discountType: offer.discountType,
        discountValue: offer.discountValue,
        minSubtotal: offer.minSubtotal,
      })),
    });
  }),
);

offersPublicRouter.post(
  "/preview",
  validate({
    body: z.object({
      code: z.string().trim().min(1).max(40),
      subtotal: z.number().nonnegative(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as { code: string; subtotal: number };
    const applied = await offerDiscount(body.subtotal, body.code);
    res.json(applied);
  }),
);
