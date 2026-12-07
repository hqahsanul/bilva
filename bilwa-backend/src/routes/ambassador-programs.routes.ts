import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  AmbassadorEnrollmentModel,
  AmbassadorProgramModel,
  BrandModel,
  BrandPartnershipModel,
  buildPaginationMeta,
  CreatorModel,
  paginationQuerySchema,
  requireAuth,
  requireRole,
  validate,
} from "../lib/index.js";

export const ambassadorProgramsRouter = Router();

const programIdParams = z.object({
  id: z.string().regex(/^abp_[A-Za-z0-9]+$/).max(64),
});

const enrollmentIdParams = programIdParams.extend({
  enrollmentId: z.string().regex(/^abe_[A-Za-z0-9]+$/).max(64),
});

const tierSchema = z.object({
  name: z.string().min(1).max(80),
  order: z.number().int().optional(),
  requirementLabel: z.string().max(500).optional(),
  perkLabel: z.string().max(500).optional(),
});

const createProgramBody = z.object({
  name: z.string().min(1).max(160),
  description: z.string().max(5000).optional(),
  partnershipId: z.string().regex(/^bpt_[A-Za-z0-9]+$/).optional(),
  tiers: z.array(tierSchema).max(20).optional(),
});

const patchProgramBody = createProgramBody.partial().extend({
  status: z.enum(["draft", "active", "archived"]).optional(),
});

const completeMilestoneBody = z.object({
  milestoneId: z.string().min(1).max(64),
});

async function requireBrand(req: { sub: string }) {
  const brand = await BrandModel.findOne({ userId: req.sub }).lean();
  if (!brand) throw ApiError.notFound("Brand profile not found");
  return brand;
}

ambassadorProgramsRouter.post(
  "/",
  requireAuth,
  requireRole("brand"),
  validate({ body: createProgramBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createProgramBody>;
    const brand = await requireBrand(req.user!);
    if (body.partnershipId) {
      const p = await BrandPartnershipModel.findOne({
        _id: body.partnershipId,
        brandId: brand._id,
        status: "active",
      }).lean();
      if (!p) throw ApiError.businessRule("Active partnership required for this program");
    }
    const doc = await AmbassadorProgramModel.create({
      brandId: brand._id,
      name: body.name,
      description: body.description ?? "",
      partnershipId: body.partnershipId,
      tiers: body.tiers ?? [],
      status: "draft",
    });
    res.status(201).json(doc);
  }),
);

ambassadorProgramsRouter.get(
  "/",
  requireAuth,
  validate({ query: paginationQuerySchema.extend({ status: z.string().optional() }) }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number; status?: string };
    const filter: Record<string, unknown> = {};
    if (req.user!.role === "brand") {
      const brand = await requireBrand(req.user!);
      filter.brandId = brand._id;
    } else {
      filter.status = "active";
    }
    if (q.status) filter.status = q.status;

    const [data, total] = await Promise.all([
      AmbassadorProgramModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      AmbassadorProgramModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

ambassadorProgramsRouter.patch(
  "/:id",
  requireAuth,
  requireRole("brand"),
  validate({ params: programIdParams, body: patchProgramBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof programIdParams>;
    const body = req.body as z.infer<typeof patchProgramBody>;
    const brand = await requireBrand(req.user!);
    const doc = await AmbassadorProgramModel.findOne({ _id: id, brandId: brand._id });
    if (!doc) throw ApiError.notFound("Program not found");
    if (body.name !== undefined) doc.name = body.name;
    if (body.description !== undefined) doc.description = body.description;
    if (body.status !== undefined) doc.status = body.status;
    if (body.tiers !== undefined) doc.set("tiers", body.tiers);
    await doc.save();
    res.json(doc);
  }),
);

ambassadorProgramsRouter.post(
  "/:id/enroll",
  requireAuth,
  requireRole("creator"),
  validate({ params: programIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof programIdParams>;
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const program = await AmbassadorProgramModel.findOne({ _id: id, status: "active" }).lean();
    if (!program) throw ApiError.notFound("Active ambassador program not found");

    try {
      const enrollment = await AmbassadorEnrollmentModel.create({
        programId: id,
        creatorId: creator._id,
        status: "enrolled",
      });
      res.status(201).json(enrollment);
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11_000) throw ApiError.conflict("Already enrolled");
      throw e;
    }
  }),
);

ambassadorProgramsRouter.get(
  "/:id/enrollments",
  requireAuth,
  requireRole("brand"),
  validate({ params: programIdParams, query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof programIdParams>;
    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const brand = await requireBrand(req.user!);
    const program = await AmbassadorProgramModel.findOne({ _id: id, brandId: brand._id }).lean();
    if (!program) throw ApiError.notFound("Program not found");

    const [data, total] = await Promise.all([
      AmbassadorEnrollmentModel.find({ programId: id })
        .sort({ enrolledAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      AmbassadorEnrollmentModel.countDocuments({ programId: id }),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

ambassadorProgramsRouter.post(
  "/:id/enrollments/:enrollmentId/milestones",
  requireAuth,
  requireRole("brand"),
  validate({ params: enrollmentIdParams, body: completeMilestoneBody }),
  asyncHandler(async (req, res) => {
    const { id, enrollmentId } = req.params as z.infer<typeof enrollmentIdParams>;
    const body = req.body as z.infer<typeof completeMilestoneBody>;
    const brand = await requireBrand(req.user!);
    const program = await AmbassadorProgramModel.findOne({ _id: id, brandId: brand._id }).lean();
    if (!program) throw ApiError.notFound("Program not found");
    const tierExists = program.tiers?.some((t) => t.id === body.milestoneId);
    if (!tierExists) throw ApiError.badRequest("Unknown milestone id");

    const enrollment = await AmbassadorEnrollmentModel.findOne({ _id: enrollmentId, programId: id });
    if (!enrollment) throw ApiError.notFound("Enrollment not found");
    if (!enrollment.completedMilestoneIds.includes(body.milestoneId)) {
      enrollment.completedMilestoneIds.push(body.milestoneId);
    }
    const allDone =
      program.tiers.length > 0 &&
      program.tiers.every((t) => enrollment.completedMilestoneIds.includes(t.id));
    if (allDone) enrollment.status = "graduated";
    await enrollment.save();
    res.json(enrollment);
  }),
);
