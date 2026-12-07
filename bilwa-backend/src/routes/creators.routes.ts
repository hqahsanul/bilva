import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  CreatorModel,
  getRedis,
  logger,
  ProfileViewModel,
  paginationQuerySchema,
  optionalAuth,
  serializeMediaFields,
  validate,
  PortfolioWorkModel,
} from "../lib/index.js";
import { toApiId } from "../lib/db/lookup.js";

export const creatorsRouter = Router();

const toCreatorApi = (doc: Record<string, unknown> & { pub_id: string }) =>
  toApiId(serializeMediaFields(doc));

const parseTags = (raw: string | string[] | undefined): string[] | undefined => {
  if (!raw) return undefined;
  const list = (Array.isArray(raw) ? raw : raw.split(","))
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return list.length ? [...new Set(list)] : undefined;
};

const listQuery = paginationQuerySchema.extend({
  q: z.string().optional(),
  category: z.string().optional(),
  country: z.string().optional(),
  city: z.string().optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  platform: z.union([z.string(), z.array(z.string())]).optional(),
  followersMin: z.coerce.number().optional(),
  followersMax: z.coerce.number().optional(),
  rateMinUSD: z.coerce.number().optional(),
  rateMaxUSD: z.coerce.number().optional(),
  minRating: z.coerce.number().optional(),
  verifiedOnly: z.coerce.boolean().optional(),
  sort: z.enum(["relevance", "followers", "engagement", "rate", "newest"]).default("relevance"),
});

creatorsRouter.get(
  "/filters/options",
  asyncHandler(async (_req, res) => {
    const cacheKey = "creator_filters_options";
    const redis = getRedis();

    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        res.json(JSON.parse(cached));
        return;
      }
    } catch (err) {
      logger.warn("failed to read creator filters from redis", { err: err instanceof Error ? err.message : String(err) });
    }

    const [categories, countries, tags, cityRows] = await Promise.all([
      CreatorModel.distinct("category"),
      CreatorModel.distinct("country"),
      CreatorModel.distinct("tags"),
      CreatorModel.aggregate<{ _id: string; cities: string[] }>([
        { $match: { country: { $ne: null } } },
        { $group: { _id: "$country", cities: { $addToSet: "$city" } } },
      ]),
    ]);
    const cities: Record<string, string[]> = {};
    cityRows.forEach((row) => (cities[row._id] = (row.cities ?? []).filter(Boolean).sort()));

    const result = {
      categories: ["All", ...categories.filter(Boolean).sort()],
      countries: ["All", ...countries.filter(Boolean).sort()],
      tags: tags.filter(Boolean).sort(),
      cities,
    };

    try {
      await redis.set(cacheKey, JSON.stringify(result), "EX", 300);
    } catch (err) {
      logger.warn("failed to write creator filters to redis", { err: err instanceof Error ? err.message : String(err) });
    }

    res.json(result);
  }),
);

creatorsRouter.get(
  "/",
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const filter: Record<string, unknown> = {};
    if (q.category && q.category !== "All") filter.category = q.category;
    if (q.country && q.country !== "All") filter.country = q.country;
    if (q.city && q.city !== "All") filter.city = q.city;
    if (q.minRating !== undefined) filter.rating = { $gte: q.minRating };
    if (q.verifiedOnly) filter.verified = true;
    if (q.followersMin !== undefined || q.followersMax !== undefined) {
      filter.followers = {
        ...(q.followersMin !== undefined ? { $gte: q.followersMin } : {}),
        ...(q.followersMax !== undefined ? { $lte: q.followersMax } : {}),
      };
    }
    if (q.rateMinUSD !== undefined || q.rateMaxUSD !== undefined) {
      filter.rateUSD = {
        ...(q.rateMinUSD !== undefined ? { $gte: q.rateMinUSD } : {}),
        ...(q.rateMaxUSD !== undefined ? { $lte: q.rateMaxUSD } : {}),
      };
    }
    if (q.platform) {
      const platforms = Array.isArray(q.platform) ? q.platform : [q.platform];
      filter.platforms = { $in: platforms };
    }
    const tagList = parseTags(q.tags);
    if (tagList?.length) filter.tags = { $in: tagList };
    if (q.q) filter.$text = { $search: q.q };

    const sort: Record<string, 1 | -1> =
      q.sort === "followers"
        ? { followers: -1 }
        : q.sort === "engagement"
          ? { engagement: -1 }
          : q.sort === "rate"
            ? { rateUSD: 1 }
            : q.sort === "newest"
              ? { createdAt: -1 }
              : { rating: -1, followers: -1 };

    const [data, total] = await Promise.all([
      CreatorModel.find(filter)
        .sort(sort)
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CreatorModel.countDocuments(filter),
    ]);

    res.json({ data: data.map((d) => toCreatorApi(d as Record<string, unknown> & { pub_id: string })), meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

creatorsRouter.get(
  "/:handle",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const handle = req.params.handle.startsWith("@") ? req.params.handle : `@${req.params.handle}`;
    const creator = await CreatorModel.findOne({ handle: handle.toLowerCase() }).lean();
    if (!creator) throw ApiError.notFound("Creator not found");

    // If an authenticated brand is viewing, record a daily unique view.
    if (req.user?.role === "brand" && req.authUserId) {
      const brand = await BrandModel.findOne({ userId: req.authUserId }).lean();
      if (brand) {
        const day = new Date().toISOString().slice(0, 10); // UTC YYYY-MM-DD
        await ProfileViewModel.updateOne(
          { creatorId: creator._id, brandId: brand._id, day },
          {
            $setOnInsert: {
              creatorId: creator._id,
              brandId: brand._id,
              brandUserId: req.authUserId,
              day,
              viewedAt: new Date(),
            },
          },
          { upsert: true },
        );
      }
    }
    const isOwner = req.authUserId && creator.userId.equals(req.authUserId);
    const filter: Record<string, any> = { creatorId: creator._id };
    if (!isOwner) {
      filter.verificationStatus = "approved";
    }
    const portfolioWorks = await PortfolioWorkModel.find(filter).sort({ createdAt: -1 }).lean();

    res.json({
      ...toCreatorApi(creator as Record<string, unknown> & { pub_id: string }),
      portfolioWorks: portfolioWorks.map(toApiId),
    });
  }),
);

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
