import type { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  EventModel,
  requireAuth,
  PromoCodeModel,
  validate,
} from "../lib/index.js";
import { ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";

const idParamsEvent = z.object({
  id: z.string().regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id").max(64),
});

const codeIdParams = idParamsEvent.extend({
  codeId: z.string().regex(/^prm_[A-Za-z0-9]+$/, "Invalid code id").max(64),
});

const createPromoCodeBody = z.object({
  code: z.string().trim().toUpperCase().min(1).max(20),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.number().min(0),
  maxUses: z.number().int().min(1).optional(),
  validFrom: z.string().datetime().optional(),
  validUntil: z.string().datetime().optional(),
  isActive: z.boolean().optional().default(true),
});

const patchPromoCodeBody = z.object({
  isActive: z.boolean().optional(),
  maxUses: z.number().int().min(1).optional(),
  validFrom: z.string().datetime().nullable().optional(),
  validUntil: z.string().datetime().nullable().optional(),
});

const validatePromoCodeBody = z.object({
  code: z.string().trim().toUpperCase(),
});

export function mountPromoCodes(router: Router) {
  router.get(
    "/:id/promo-codes",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const rows = await PromoCodeModel.find({ eventId: event._id }).sort({ createdAt: -1 }).lean();
      res.json({ data: rows });
    }),
  );

  router.post(
    "/:id/promo-codes",
    requireAuth,
    validate({ params: idParamsEvent, body: createPromoCodeBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof createPromoCodeBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId });
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const existing = await PromoCodeModel.findOne({ eventId: event._id, code: body.code });
      if (existing) throw ApiError.badRequest("Promo code already exists for this event");

      const doc = await PromoCodeModel.create({
        eventId: event._id,
        code: body.code,
        discountType: body.discountType,
        discountValue: body.discountValue,
        maxUses: body.maxUses,
        validFrom: body.validFrom ? new Date(body.validFrom) : undefined,
        validUntil: body.validUntil ? new Date(body.validUntil) : undefined,
        isActive: body.isActive ?? true,
      });
      res.status(201).json(doc);
    }),
  );

  router.patch(
    "/:id/promo-codes/:codeId",
    requireAuth,
    validate({ params: codeIdParams, body: patchPromoCodeBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId, codeId } = req.params as z.infer<typeof codeIdParams>;
      const body = req.body as z.infer<typeof patchPromoCodeBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const code = await PromoCodeModel.findOne({ pub_id: codeId, eventId: event._id });
      if (!code) throw ApiError.notFound("Promo code not found");

      if (body.isActive !== undefined) code.isActive = body.isActive;
      if (body.maxUses !== undefined) code.maxUses = body.maxUses;
      if (body.validFrom !== undefined)
        code.validFrom = body.validFrom === null ? undefined : new Date(body.validFrom);
      if (body.validUntil !== undefined)
        code.validUntil = body.validUntil === null ? undefined : new Date(body.validUntil);

      await code.save();
      res.json(code);
    }),
  );

  router.delete(
    "/:id/promo-codes/:codeId",
    requireAuth,
    validate({ params: codeIdParams }),
    asyncHandler(async (req, res) => {
      const { id: eventId, codeId } = req.params as z.infer<typeof codeIdParams>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const code = await PromoCodeModel.findOne({ pub_id: codeId, eventId: event._id });
      if (!code) throw ApiError.notFound("Promo code not found");
      
      if (code.usesCount > 0) throw ApiError.badRequest("Cannot delete a promo code that has been used");
      await PromoCodeModel.deleteOne({ _id: code._id });
      res.status(204).send();
    }),
  );

  router.post(
    "/:id/promo-codes/validate",
    validate({ params: idParamsEvent, body: validatePromoCodeBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof validatePromoCodeBody>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");

      const code = await PromoCodeModel.findOne({ eventId: event._id, code: body.code }).lean();
      if (!code) throw ApiError.badRequest("Invalid promo code");
      if (!code.isActive) throw ApiError.badRequest("Promo code is inactive");
      if (code.maxUses && code.usesCount >= code.maxUses) throw ApiError.badRequest("Promo code limit reached");
      
      const now = new Date();
      if (code.validFrom && now < code.validFrom) throw ApiError.badRequest("Promo code is not yet valid");
      if (code.validUntil && now > code.validUntil) throw ApiError.badRequest("Promo code has expired");

      res.json({
        valid: true,
        discountType: code.discountType,
        discountValue: code.discountValue,
      });
    }),
  );
}
