import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  paginationQuerySchema,
  PLATFORM_REPORT_TARGET_TYPES,
  PlatformReportModel,
  rateLimit,
  requireAuth,
  validate,
} from "../lib/index.js";
import { assertReportTargetExists } from "../lib/trust/report-target.js";

export const reportsRouter = Router();

const REPORT_REASONS = [
  "spam",
  "scam",
  "harassment",
  "impersonation",
  "inappropriate_content",
  "fraud",
  "other",
] as const;

const createReportBody = z.object({
  targetType: z.enum(PLATFORM_REPORT_TARGET_TYPES),
  targetId: z.string().min(1).max(64),
  reason: z.enum(REPORT_REASONS),
  details: z.string().max(5000).optional(),
});

reportsRouter.post(
  "/",
  requireAuth,
  rateLimit({ bucket: "report-create", windowSeconds: 3600, max: 20, keyResolver: (r) => r.user?.sub ?? r.ip ?? "anon" }),
  validate({ body: createReportBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createReportBody>;
    if (body.targetType === "user" && body.targetId === req.user!.sub) {
      throw ApiError.badRequest("You cannot report yourself");
    }
    await assertReportTargetExists(body.targetType, body.targetId);

    try {
      const doc = await PlatformReportModel.create({
        targetType: body.targetType,
        targetId: body.targetId,
        reporterUserId: req.user!.sub,
        reason: body.reason,
        details: body.details,
        status: "open",
      });
      res.status(201).json(doc);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "code" in err && (err as { code: number }).code === 11000) {
        throw ApiError.businessRule("You already have an open report for this target");
      }
      throw err;
    }
  }),
);

reportsRouter.get(
  "/me",
  requireAuth,
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const filter = { reporterUserId: req.user!.sub };
    const [data, total] = await Promise.all([
      PlatformReportModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      PlatformReportModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);
