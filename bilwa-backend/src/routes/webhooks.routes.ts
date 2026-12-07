import { Router } from "express";
import crypto from "crypto";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  paginationQuerySchema,
  requireAuth,
  validate,
  WebhookEndpointModel,
  WebhookDeliveryModel,
} from "../lib/index.js";

export const webhooksRouter = Router();
webhooksRouter.use(requireAuth);

const WEBHOOK_EVENT_TYPES = [
  "ticket.purchased",
  "ticket.checked_in",
  "ticket.cancelled",
  "ticket.transferred",
  "event.published",
  "event.updated",
  "event.cancelled",
  "attendee.rsvp",
] as const;

const createBody = z.object({
  url: z.string().url().max(2048),
  events: z.array(z.string().max(60)).max(20).optional().default([]),
  description: z.string().max(500).optional(),
});

const patchBody = z.object({
  url: z.string().url().max(2048).optional(),
  events: z.array(z.string().max(60)).max(20).optional(),
  active: z.boolean().optional(),
  description: z.string().max(500).optional(),
});

/** Create a new webhook endpoint. */
webhooksRouter.post(
  "/",
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const { url, events, description } = req.body as z.infer<typeof createBody>;
    const userId = req.authUserId!;

    const secret = `whsec_${crypto.randomBytes(24).toString("hex")}`;

    const doc = await WebhookEndpointModel.create({
      userId,
      url,
      secret,
      events,
      description,
    });

    res.status(201).json({
      id: doc.pub_id,
      url: doc.url,
      events: doc.events,
      active: doc.active,
      description: doc.description,
      /** Secret shown only on creation. */
      secret,
      createdAt: (doc as any).createdAt,
    });
  }),
);

/** List webhook endpoints. */
webhooksRouter.get(
  "/",
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const { page, pageSize } = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const userId = req.authUserId!;

    const filter = { userId };
    const [rows, total] = await Promise.all([
      WebhookEndpointModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      WebhookEndpointModel.countDocuments(filter),
    ]);

    res.json({
      data: rows.map((r) => ({
        id: r.pub_id,
        url: r.url,
        events: r.events,
        active: r.active,
        description: r.description,
        createdAt: (r as any).createdAt,
      })),
      meta: buildPaginationMeta(total, page, pageSize),
    });
  }),
);

/** Update a webhook endpoint. */
webhooksRouter.patch(
  "/:webhookId",
  validate({ body: patchBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof patchBody>;
    const doc = await WebhookEndpointModel.findOneAndUpdate(
      { pub_id: req.params.webhookId, userId: req.authUserId! },
      { $set: body },
      { new: true },
    ).lean();
    if (!doc) throw ApiError.notFound("Webhook not found");
    res.json({
      id: doc.pub_id,
      url: doc.url,
      events: doc.events,
      active: doc.active,
      description: doc.description,
    });
  }),
);

/** Delete a webhook endpoint. */
webhooksRouter.delete(
  "/:webhookId",
  asyncHandler(async (req, res) => {
    const doc = await WebhookEndpointModel.findOneAndDelete({
      pub_id: req.params.webhookId,
      userId: req.authUserId!,
    });
    if (!doc) throw ApiError.notFound("Webhook not found");
    res.json({ success: true });
  }),
);

/** List recent deliveries for a webhook. */
webhooksRouter.get(
  "/:webhookId/deliveries",
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const { page, pageSize } = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const ep = await WebhookEndpointModel.findOne({
      pub_id: req.params.webhookId,
      userId: req.authUserId!,
    }).lean();
    if (!ep) throw ApiError.notFound("Webhook not found");

    const filter = { endpointId: ep._id };
    const [rows, total] = await Promise.all([
      WebhookDeliveryModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      WebhookDeliveryModel.countDocuments(filter),
    ]);

    res.json({
      data: rows.map((r) => ({
        id: r.pub_id,
        eventType: r.eventType,
        status: r.status,
        responseStatus: r.responseStatus,
        attempt: r.attempt,
        deliveredAt: r.deliveredAt,
        createdAt: (r as any).createdAt,
      })),
      meta: buildPaginationMeta(total, page, pageSize),
    });
  }),
);

/** Get supported event types. */
webhooksRouter.get("/event-types", (_req, res) => {
  res.json({ data: WEBHOOK_EVENT_TYPES });
});
