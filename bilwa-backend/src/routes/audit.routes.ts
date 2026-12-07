import { Router } from "express";
import { z } from "zod";
import {
  asyncHandler,
  buildPaginationMeta,
  paginationQuerySchema,
  requireAuth,
  validate,
  AuditEventModel,
} from "../lib/index.js";

export const auditRouter = Router();
auditRouter.use(requireAuth);

const listQuery = paginationQuerySchema.extend({
  action: z.string().max(120).optional(),
  targetType: z.string().max(60).optional(),
  targetId: z.string().max(120).optional(),
});

/** List audit logs for the authenticated user's actions. */
auditRouter.get(
  "/",
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { page, pageSize, action, targetType, targetId } = req.query as unknown as z.infer<typeof listQuery>;
    const userId = req.authUserId!.toString();

    const filter: Record<string, unknown> = { actorUserId: userId };
    if (action) filter.action = action;
    if (targetType) filter.targetType = targetType;
    if (targetId) filter.targetId = targetId;

    const [rows, total] = await Promise.all([
      AuditEventModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      AuditEventModel.countDocuments(filter),
    ]);

    res.json({
      data: rows.map((r) => ({
        id: r.pub_id,
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        meta: r.meta,
        createdAt: (r as any).createdAt,
      })),
      meta: buildPaginationMeta(total, page, pageSize),
    });
  }),
);
