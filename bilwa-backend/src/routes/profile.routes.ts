import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  CampaignModel,
  CreatorAudienceInsightModel,
  CreatorModel,
  ProfileViewModel,
  requireAuth,
  requireRole,
  ReviewModel,
  serializeMediaFields,
  serializeMediaValue,
  StoreLeadModel,
  StorePageModel,
  storedMediaInputSchema,
  UserModel,
} from "../lib/index.js";
import { generateAudienceInsight, generateBrandAudienceInsight } from "../lib/audience/insights.js";
import { getShoutMediaUrls, isShoutLocked } from "../lib/store/shoutEngagement.js";
import { requestCreatorVerification } from "../lib/trust/verification.js";

export const profileRouter = Router();

type LeanProfileDoc = Record<string, unknown> & { _id: unknown; pub_id: string };

const USER_PUB_ID = /^usr_[A-Za-z0-9]+$/;
const OBJECT_ID_HEX = /^[a-f0-9]{24}$/i;

async function resolveUserRef(ref: string) {
  if (USER_PUB_ID.test(ref)) {
    const user = await UserModel.findOne({ pub_id: ref }).select("_id").lean();
    if (!user) throw ApiError.notFound("User not found");
    return user._id;
  }
  if (OBJECT_ID_HEX.test(ref)) {
    const user = await UserModel.findById(ref).select("_id").lean();
    if (!user) throw ApiError.notFound("User not found");
    return user._id;
  }
  throw ApiError.badRequest("Invalid user id");
}

async function resolveBrandRef(ref: string) {
  const byPub = await BrandModel.findOne({ pub_id: ref }).lean();
  if (byPub) return byPub;
  if (OBJECT_ID_HEX.test(ref)) {
    const byMongo = await BrandModel.findById(ref).lean();
    if (byMongo) return byMongo;
  }
  throw ApiError.notFound("Brand not found");
}

function toPublicProfile(type: "brand" | "creator", doc: LeanProfileDoc) {
  const { _id, pub_id, ...rest } = doc;
  return serializeMediaFields({ type, id: pub_id, ...rest });
}

async function buildReviewsPayload(subject: "creator" | "brand", subjectId: string) {
  const filter = { subject, subjectId, published: { $ne: false } };
  const [rows, total] = await Promise.all([
    ReviewModel.find(filter).sort({ createdAt: -1 }).limit(20).lean(),
    ReviewModel.countDocuments(filter),
  ]);

  const scoreSum = rows.reduce((s, r) => s + (r.scoreOverall ?? 0), 0);
  const score = rows.length ? Math.round((scoreSum / rows.length) * 10) / 10 : 0;

  const categoryMap = new Map<string, { sum: number; n: number }>();
  for (const r of rows) {
    for (const c of r.scores ?? []) {
      if (!c?.label || typeof c.value !== "number") continue;
      const cur = categoryMap.get(c.label) ?? { sum: 0, n: 0 };
      cur.sum += c.value;
      cur.n += 1;
      categoryMap.set(c.label, cur);
    }
  }
  const categories = [...categoryMap.entries()]
    .map(([label, { sum, n }]) => ({ label, value: Math.round((sum / n) * 10) / 10 }))
    .slice(0, 6);

  const highlightedQuote = rows.find((r) => r.quote?.trim())?.quote?.trim();

  return {
    summary: {
      score,
      count: total,
      categories,
      ...(highlightedQuote ? { highlightedQuote } : {}),
    },
    data: rows.map((r) => ({
      id: r.pub_id,
      subject: r.subject,
      subjectId: r.subjectId,
      fromUserId: String(r.fromUserId),
      fromRole: r.fromRole,
      campaignId: r.campaignId ? String(r.campaignId) : undefined,
      published: r.published !== false,
      scoreOverall: r.scoreOverall,
      scores: (r.scores ?? []).map((s) => ({ label: s.label ?? "", value: s.value ?? 0 })),
      quote: r.quote,
      createdAt: (r as { createdAt?: Date }).createdAt?.toISOString?.() ?? new Date().toISOString(),
    })),
    meta: {
      page: 1,
      pageSize: 20,
      total,
      totalPages: Math.max(1, Math.ceil(total / 20)),
    },
  };
}

async function buildProfileViewsPayload(creatorMongoId: unknown, days = 30, page = 1, pageSize = 20) {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - days);
  const filter = { creatorId: creatorMongoId, viewedAt: { $gte: since } };
  const skip = Math.max(0, (page - 1) * pageSize);

  const [rows, total] = await Promise.all([
    ProfileViewModel.find(filter).sort({ viewedAt: -1 }).skip(skip).limit(pageSize).lean(),
    ProfileViewModel.countDocuments(filter),
  ]);

  const brandIds = [...new Set(rows.map((r) => r.brandId).filter(Boolean))];
  const brands = brandIds.length
    ? await BrandModel.find({ _id: { $in: brandIds } })
        .select("pub_id name logoUrl verified")
        .lean()
    : [];
  const brandById = new Map(brands.map((b) => [String(b._id), b]));

  return {
    data: rows.map((r) => {
      const brand = brandById.get(String(r.brandId));
      return {
        id: r.pub_id,
        viewedAt: (r.viewedAt ?? new Date()).toISOString(),
        brand: {
          id: brand?.pub_id ?? String(r.brandId),
          name: brand?.name ?? "Brand",
          logoUrl: serializeMediaValue(brand?.logoUrl ?? null) ?? null,
          verified: Boolean(brand?.verified),
        },
      };
    }),
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize) || 1),
    },
  };
}

const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(url.split("?")[0] ?? "");

/** Bilva connect audience + shout engagement + latest shout media. */
async function buildLinkmeProfileExtras(userId: string | { toString(): string }) {
  const ownerId = String(userId);
  const [totalAudience, store] = await Promise.all([
    StoreLeadModel.countDocuments({ ownerUserId: ownerId }),
    StorePageModel.findOne({ userId: ownerId }).select("links").lean(),
  ]);

  type ShoutLink = {
    id: string;
    icon?: string;
    active?: boolean;
    url?: string;
    label?: string;
    coverImageUrl?: string;
    shoutMediaUrls?: string[];
    postedAt?: Date;
    startsAt?: Date;
    shoutLikes?: number;
    shoutCommentCount?: number;
  };

  const shouts = ((store?.links ?? []) as ShoutLink[])
    .filter((l) => l.icon === "shout" && l.active !== false)
    .sort((a, b) => {
      const ta = new Date(a.postedAt ?? a.startsAt ?? 0).getTime();
      const tb = new Date(b.postedAt ?? b.startsAt ?? 0).getTime();
      return tb - ta;
    });

  const shoutCount = shouts.length;
  const totalLikes = shouts.reduce((s, l) => s + (l.shoutLikes ?? 0), 0);
  const totalComments = shouts.reduce((s, l) => s + (l.shoutCommentCount ?? 0), 0);
  const totalEngagements = totalLikes + totalComments;
  const avgEngagement = shoutCount > 0 ? Math.round((totalEngagements / shoutCount) * 10) / 10 : 0;

  const latestMedia: Array<{
    url: string;
    isVideo: boolean;
    shoutId: string;
    shoutLabel: string;
    postedAt?: string;
  }> = [];

  for (const shout of shouts) {
    if (isShoutLocked(shout.url)) continue;
    const postedAt = shout.postedAt ?? shout.startsAt;
    for (const raw of getShoutMediaUrls(shout)) {
      const url = serializeMediaValue(raw) ?? raw;
      latestMedia.push({
        url,
        isVideo: isVideoUrl(url),
        shoutId: shout.id,
        shoutLabel: shout.label ?? "Shout",
        postedAt: postedAt ? new Date(postedAt).toISOString() : undefined,
      });
      if (latestMedia.length >= 5) break;
    }
    if (latestMedia.length >= 5) break;
  }

  return {
    linkmeStats: {
      totalAudience,
      shoutCount,
      totalLikes,
      totalComments,
      avgEngagement,
    },
    latestMedia,
  };
}

profileRouter.get(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.authUserId!;
    if (req.user!.role === "brand") {
      const brand = await BrandModel.findOne({ userId }).lean();
      if (!brand) throw ApiError.notFound("Brand profile not found");
      res.json(toPublicProfile("brand", brand as LeanProfileDoc));
      return;
    }
    if (req.user!.role === "shopper") {
      const user = await UserModel.findById(userId).lean();
      if (!user) throw ApiError.notFound("User not found");
      res.json({
        type: "shopper",
        id: user.pub_id,
        name: user.name,
        email: user.email,
      });
      return;
    }
    const creator = await CreatorModel.findOne({ userId }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    res.json(toPublicProfile("creator", creator as LeanProfileDoc));
  }),
);

/** Single payload for the /profile page: profile + reviews (+ views for creators). */
profileRouter.get(
  "/profile/page",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.authUserId!;
    const role = req.user!.role;

    if (role === "shopper") {
      const user = await UserModel.findById(userId).lean();
      if (!user) throw ApiError.notFound("User not found");
      res.json({
        profile: {
          type: "shopper",
          id: user.pub_id,
          name: user.name,
          email: user.email,
        },
        reviews: {
          summary: { score: 0, count: 0, categories: [] },
          data: [],
          meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
        },
      });
      return;
    }

    if (role === "brand") {
      const brand = await BrandModel.findOne({ userId }).lean();
      if (!brand) throw ApiError.notFound("Brand profile not found");
      const profile = toPublicProfile("brand", brand as LeanProfileDoc);
      const [reviews, linkme] = await Promise.all([
        buildReviewsPayload("brand", brand.pub_id),
        buildLinkmeProfileExtras(userId),
      ]);
      res.json({ profile, reviews, ...linkme });
      return;
    }

    const creator = await CreatorModel.findOne({ userId }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const profile = toPublicProfile("creator", creator as LeanProfileDoc);
    const [reviews, profileViews, linkme] = await Promise.all([
      buildReviewsPayload("creator", creator.pub_id),
      buildProfileViewsPayload(creator._id, 30, 1, 20),
      buildLinkmeProfileExtras(userId),
    ]);
    res.json({ profile, reviews, profileViews, ...linkme });
  }),
);

const brandUpdateSchema = z.object({
  name: z.string().optional(),
  tagline: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  website: z.string().url().optional().or(z.literal("")),
  contactEmail: z.string().email().optional().or(z.literal("")),
  logoUrl: storedMediaInputSchema.optional(),
  focusTags: z.array(z.string()).optional(),
});

const creatorUpdateSchema = z.object({
  name: z.string().optional(),
  handle: z.string().optional(),
  img: storedMediaInputSchema.optional(),
  bio: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  category: z.string().optional(),
  niche: z.string().optional(),
  tags: z.array(z.string()).optional(),
  rateUSD: z.number().nonnegative().optional(),
  startingRateUSD: z.number().nonnegative().optional(),
  social: z
    .object({ instagram: z.string().optional(), tiktok: z.string().optional(), youtube: z.string().optional() })
    .optional(),
  kit: z
    .object({
      primaryFormat: z.string().optional(),
      turnaround: z.string().optional(),
      audience: z.string().optional(),
      languages: z.array(z.string()).optional(),
    })
    .optional(),
});

profileRouter.patch(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.authUserId!;
    if (req.user!.role === "brand") {
      const body = brandUpdateSchema.parse(req.body);
      const brand = await BrandModel.findOneAndUpdate({ userId }, { $set: body }, { new: true }).lean();
      if (!brand) throw ApiError.notFound("Brand profile not found");
      if (body.name) await UserModel.updateOne({ _id: userId }, { $set: { name: body.name } });
      const { _id, pub_id, ...rest } = brand;
      res.json(serializeMediaFields({ type: "brand", id: pub_id, ...rest }));
      return;
    }
    if (req.user!.role === "shopper") {
      throw ApiError.badRequest("Shopper profiles are managed via account settings.");
    }
    const body = creatorUpdateSchema.parse(req.body);
    const { startingRateUSD, rateUSD, ...restBody } = body;
    const $set: Record<string, unknown> = { ...restBody };
    const rate = startingRateUSD ?? rateUSD;
    if (rate !== undefined) {
      $set.rateUSD = rate;
      $set["stats.startingRateUSD"] = rate;
    }
    const creator = await CreatorModel.findOneAndUpdate({ userId }, { $set }, { new: true }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    if (body.name) await UserModel.updateOne({ _id: userId }, { $set: { name: body.name } });
    const { _id, pub_id, ...creatorRest } = creator;
    res.json(serializeMediaFields({ type: "creator", ...creatorRest, id: pub_id }));
  }),
);

/** Brand profile for a user account (public user id in route, e.g. `usr_…`). */
profileRouter.get(
  "/brands/user/:userRef",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userObjectId = await resolveUserRef(req.params.userRef);
    const brand = await BrandModel.findOne({ userId: userObjectId }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    res.json(toPublicProfile("brand", brand as LeanProfileDoc));
  }),
);

/** Completed campaigns for a brand profile page (brand public id in route). */
profileRouter.get(
  "/brands/:brandId/completed-campaigns",
  requireAuth,
  asyncHandler(async (req, res) => {
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 20) : 8;
    const brand = await resolveBrandRef(req.params.brandId);
    const rows = await CampaignModel.find({ brandId: brand._id, status: "completed" })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .select("pub_id name brief category budgetUSD hiredCount slots updatedAt rating")
      .lean();

    res.json({
      data: rows.map((c) => ({
        id: c.pub_id,
        name: c.name,
        brief: c.brief ?? "",
        category: c.category ?? "",
        budgetUSD: c.budgetUSD ?? 0,
        hiredCount: c.hiredCount ?? 0,
        slots: c.slots ?? 1,
        completedAt: c.updatedAt?.toISOString?.() ?? null,
        rating: {
          score: c.rating?.score ?? 0,
          reviewCount: c.rating?.reviewCount ?? 0,
        },
      })),
    });
  }),
);

profileRouter.get(
  "/profile/audience-insights",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await CreatorAudienceInsightModel.find({ userId: req.authUserId! })
      .sort({ generatedAt: -1 })
      .limit(8)
      .lean();
    res.json({ data });
  }),
);

profileRouter.post(
  "/profile/audience-insights/generate",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.authUserId!;
    if (req.user!.role === "brand") {
      const brand = await BrandModel.findOne({ userId });
      if (!brand) throw ApiError.notFound("Brand profile not found");
      const insight = await generateBrandAudienceInsight(brand);
      res.status(201).json(insight);
      return;
    }
    if (req.user!.role === "shopper") {
      throw ApiError.badRequest("Audience insights are for store owners.");
    }
    const creator = await CreatorModel.findOne({ userId });
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const insight = await generateAudienceInsight(creator);
    res.status(201).json(insight);
  }),
);

profileRouter.post(
  "/verification/request",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    const creator = await requestCreatorVerification(req.authUserId!);
    res.status(201).json({
      creatorId: creator.pub_id,
      verificationStatus: creator.verificationStatus,
      verificationRequestedAt: creator.verificationRequestedAt,
    });
  }),
);
