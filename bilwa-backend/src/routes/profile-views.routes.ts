import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  CreatorModel,
  paginationQuerySchema,
  ProfileViewModel,
  requireAuth,
  requireRole,
  serializeMediaValue,
  validate,
} from "../lib/index.js";

export const profileViewsRouter = Router();

profileViewsRouter.get(
  "/me",
  requireAuth,
  requireRole("creator"),
  validate({ query: paginationQuerySchema.extend({ days: z.coerce.number().min(1).max(90).default(30) }) }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number; days: number };
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const since = new Date(Date.now() - q.days * 24 * 60 * 60 * 1000);
    const filter = { creatorId: creator._id, viewedAt: { $gte: since } };

    const [rows, total] = await Promise.all([
      ProfileViewModel.find(filter)
        .sort({ viewedAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      ProfileViewModel.countDocuments(filter),
    ]);

    const brandIds = rows.map((r) => r.brandId);
    const brands = await BrandModel.find({ _id: { $in: brandIds } }).lean();
    const byId = new Map(brands.map((b) => [String(b._id), b]));

    res.json({
      data: rows.map((r) => {
        const b = byId.get(String(r.brandId));
        return {
          id: r.pub_id,
          viewedAt: r.viewedAt,
          brand: b
            ? {
                id: b.pub_id,
                name: b.name,
                logoUrl: serializeMediaValue(b.logoUrl ?? null) ?? null,
                verified: !!b.verified,
              }
            : { id: String(r.brandId), name: "Brand", logoUrl: null, verified: false },
        };
      }),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

