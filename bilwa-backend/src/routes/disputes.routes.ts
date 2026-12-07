import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  DISPUTE_SUBJECT_TYPES,
  DisputeModel,
  paginationQuerySchema,
  rateLimit,
  requireAuth,
  validate,
} from "../lib/index.js";
import { assertCanOpenDispute } from "../lib/trust/dispute-access.js";

export const disputesRouter = Router();

const DISPUTE_REASONS = [
  "payment_not_received",
  "work_not_delivered",
  "quality_issue",
  "ticket_refund",
  "event_cancelled",
  "other",
] as const;

const createDisputeBody = z.object({
  subjectType: z.enum(DISPUTE_SUBJECT_TYPES),
  subjectId: z.string().min(1).max(64),
  relatedId: z.string().min(1).max(64).optional(),
  againstUserId: z.string().min(1).max(64).optional(),
  reason: z.enum(DISPUTE_REASONS),
  details: z.string().max(5000).optional(),
});

disputesRouter.post(
  "/",
  requireAuth,
  rateLimit({ bucket: "dispute-create", windowSeconds: 3600, max: 10, keyResolver: (r) => r.user?.sub ?? r.ip ?? "anon" }),
  validate({ body: createDisputeBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createDisputeBody>;
    await assertCanOpenDispute(body.subjectType, body.subjectId, req.user!);

    try {
      const doc = await DisputeModel.create({
        subjectType: body.subjectType,
        subjectId: body.subjectId,
        relatedId: body.relatedId,
        openedByUserId: req.user!.sub,
        againstUserId: body.againstUserId,
        reason: body.reason,
        details: body.details,
        status: "open",
      });
      res.status(201).json(doc);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "code" in err && (err as { code: number }).code === 11000) {
        throw ApiError.businessRule("You already have an open dispute for this subject");
      }
      throw err;
    }
  }),
);

disputesRouter.get(
  "/me",
  requireAuth,
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const filter = { openedByUserId: req.user!.sub };
    const [data, total] = await Promise.all([
      DisputeModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      DisputeModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);
