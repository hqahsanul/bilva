import { Router } from "express";
import { z } from "zod";
import {
  asyncHandler,
  buildPaginationMeta,
  NotificationModel,
  paginationQuerySchema,
  requireAuth,
  validate,
} from "../lib/index.js";

export const notificationsRouter = Router();

notificationsRouter.get(
  "/",
  requireAuth,
  validate({ query: paginationQuerySchema.extend({ unread: z.coerce.boolean().optional() }) }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number; unread?: boolean };
    const filter: Record<string, unknown> = { userId: req.authUserId! };
    if (q.unread) filter.read = false;
    const [data, total] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      NotificationModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

notificationsRouter.post(
  "/read",
  requireAuth,
  validate({
    body: z.union([
      z.object({ ids: z.array(z.string()).min(1) }),
      z.object({ all: z.literal(true) }),
    ]),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as { ids?: string[]; all?: true };
    if (body.all) {
      await NotificationModel.updateMany({ userId: req.authUserId!, read: false }, { $set: { read: true } });
    } else if (body.ids?.length) {
      await NotificationModel.updateMany(
        { _id: { $in: body.ids }, userId: req.authUserId! },
        { $set: { read: true } },
      );
    }
    res.status(204).end();
  }),
);
