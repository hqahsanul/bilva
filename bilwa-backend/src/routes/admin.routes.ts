import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  CreatorModel,
  paginationQuerySchema,
  PLATFORM_REPORT_STATUSES,
  PLATFORM_REPORT_TARGET_TYPES,
  PlatformReportModel,
  PlatformBlocklistModel,
  requireAdmin,
  requireAuth,
  validate,
} from "../lib/index.js";
import { applyVerificationDecision } from "../lib/trust/verification.js";
import { adminAgenciesRouter } from "./admin-agencies.routes.js";

export const adminRouter = Router();
adminRouter.use("/agencies", adminAgenciesRouter);

adminRouter.use(requireAuth, requireAdmin);

const reportListQuery = paginationQuerySchema.extend({
  status: z.enum(PLATFORM_REPORT_STATUSES).optional(),
  targetType: z.enum(PLATFORM_REPORT_TARGET_TYPES).optional(),
});

const patchReportBody = z.object({
  status: z.enum(["under_review", "resolved", "dismissed"]),
  moderatorNote: z.string().max(5000).optional(),
});

const verificationDecisionBody = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(2000).optional(),
});

const creatorIdParams = z.object({
  creatorId: z.string().regex(/^cre_[A-Za-z0-9]+$/).max(64),
});

const idParams = z.object({ id: z.string().min(1).max(64) });

adminRouter.get(
  "/reports",
  validate({ query: reportListQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof reportListQuery>;
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.targetType) filter.targetType = q.targetType;
    if (!q.status) filter.status = { $in: ["open", "under_review"] };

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

adminRouter.patch(
  "/reports/:id",
  validate({ params: idParams, body: patchReportBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const body = req.body as z.infer<typeof patchReportBody>;
    const report = await PlatformReportModel.findById(id);
    if (!report) throw ApiError.notFound("Report not found");
    report.status = body.status;
    if (body.moderatorNote !== undefined) report.moderatorNote = body.moderatorNote;
    if (body.status === "resolved" || body.status === "dismissed") {
      report.resolvedAt = new Date();
      report.resolvedByUserId = req.user!.sub;
    }
    await report.save();
    res.json(report);
  }),
);

adminRouter.get(
  "/creators/verification",
  validate({
    query: paginationQuerySchema.extend({
      status: z.enum(["unverified", "pending", "verified", "rejected"]).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number; status?: string };
    const filter: Record<string, unknown> = {};
    if (q.status) filter.verificationStatus = q.status;
    else filter.verificationStatus = "pending";

    const [data, total] = await Promise.all([
      CreatorModel.find(filter)
        .sort({ verificationRequestedAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .select("pub_id name handle verificationStatus verificationRequestedAt verificationNote")
        .lean(),
      CreatorModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

adminRouter.post(
  "/creators/:creatorId/verification",
  validate({ params: creatorIdParams, body: verificationDecisionBody }),
  asyncHandler(async (req, res) => {
    const { creatorId } = req.params as z.infer<typeof creatorIdParams>;
    const body = req.body as z.infer<typeof verificationDecisionBody>;
    const creator = await CreatorModel.findOne({ pub_id: creatorId });
    if (!creator) throw ApiError.notFound("Creator not found");
    applyVerificationDecision(creator, body.decision);
    if (body.note !== undefined) creator.verificationReviewNote = body.note;
    creator.verificationReviewedAt = new Date();
    await creator.save();
    res.json({
      creatorId: creator.pub_id,
      verificationStatus: creator.verificationStatus,
      verificationNote: creator.verificationReviewNote,
    });
  }),
);

adminRouter.get(
  "/blocklist",
  asyncHandler(async (_req, res) => {
    const data = await PlatformBlocklistModel.find().sort({ createdAt: -1 }).limit(200).lean();
    res.json({ data });
  }),
);

