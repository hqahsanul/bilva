import { Router } from "express";
import { z } from "zod";
import { ApiError, asyncHandler, rateLimit, validate, BilwaOrderModel, getOrCreateBilwaSettings } from "../lib/index.js";
import { applyDeliveryUpdate, parseDeliveryStatus, secretsMatch } from "../lib/crm/delivery-partner.js";

/** Partner callback. Authenticated with the secret from CRM Settings, not a staff session. */
export const deliveryRouter = Router();

deliveryRouter.post(
  "/webhook",
  rateLimit({ bucket: "delivery-webhook", windowSeconds: 60, max: 60 }),
  validate({
    body: z
      .object({
        orderId: z.string().trim().min(1).optional(),
        trackingNumber: z.string().trim().min(1).optional(),
        status: z.string().trim().min(1),
        note: z.string().trim().max(500).optional(),
      })
      .refine((body) => Boolean(body.orderId || body.trackingNumber), {
        message: "orderId or trackingNumber is required",
      }),
  }),
  asyncHandler(async (req, res) => {
    const settings = await getOrCreateBilwaSettings();
    if (!settings.deliveryByPartner || !settings.deliveryWebhookSecret) {
      throw ApiError.businessRule("Delivery partner webhook is not configured.");
    }
    const given = String(req.get("x-bilva-delivery-secret") || "");
    if (!secretsMatch(given, settings.deliveryWebhookSecret)) {
      throw ApiError.unauthorized("Invalid delivery secret.");
    }
    const body = req.body as { orderId?: string; trackingNumber?: string; status: string; note?: string };
    const status = parseDeliveryStatus(body.status);
    if (!status) throw ApiError.badRequest("Unknown delivery status.");
    const order = body.orderId
      ? await BilwaOrderModel.findOne({ orderId: body.orderId })
      : await BilwaOrderModel.findOne({ trackingNumber: body.trackingNumber });
    if (!order) throw ApiError.notFound("Order not found");
    await applyDeliveryUpdate(order, {
      trackingNumber: body.trackingNumber ?? order.trackingNumber,
      fulfilmentStatus: status,
      note: body.note,
      source: "webhook",
    });
    res.json({ ok: true, orderId: order.orderId, status: order.fulfilmentStatus });
  }),
);
