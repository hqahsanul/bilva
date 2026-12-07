import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  CreatorModel,
  HeaderRentContractModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  requireRole,
  ReviewModel,
  Topics,
  UserModel,
  validate,
} from "../lib/index.js";
import { ensureHeaderRentContractThread } from "../lib/collaboration/header-rent-thread.js";
import { ensureBrandCreatorThread } from "../lib/collaboration/partnership-thread.js";
import { addMonths, parsePartnershipDate, resolveEndsAt } from "../lib/partnership/terms.js";
import {
  addBrandEscrowForHeaderRent,
  lockBrandEscrowForHeaderRent,
  refundHeaderRentEscrow,
  releaseHeaderRentEscrow,
} from "../lib/wallet/header-rent-escrow.js";
import { newId } from "../lib/utils/id.js";

export const headerRentRouter = Router();

const contractIdParams = z.object({
  id: z.string().regex(/^hrn_[A-Za-z0-9]+$/).max(64),
});

const createBody = z
  .object({
    creatorId: z.string().regex(/^cre_[A-Za-z0-9]+$/),
    placement: z.enum(["header", "bio"]),
    socialAccountId: z.string().regex(/^acc_[A-Za-z0-9]+$/).optional(),
    title: z.string().min(1).max(200),
    description: z.string().max(10_000).optional(),
    brandCopy: z.string().max(2_000).optional(),
    totalAmountUSD: z.number().min(1),
    startsAt: z.string().min(1),
    endsAt: z.string().optional(),
    termMonths: z.number().int().min(1).max(120).optional(),
    autoRenew: z.boolean().optional(),
  })
  .refine((b) => !!(b.endsAt?.trim() || b.termMonths), {
    message: "Provide an end date or term length in months",
  });

const releaseBody = z.object({
  amountUSD: z.number().min(0.01).optional(),
  note: z.string().max(500).optional(),
});

const renewBody = z.object({
  termMonths: z.number().int().min(1).max(120).optional(),
  additionalAmountUSD: z.number().min(0).optional(),
});

const suspendBody = z.object({
  reason: z.string().max(500).optional(),
});

const listQuery = paginationQuerySchema.extend({
  status: z
    .enum(["pending_creator", "active", "suspended", "completed", "cancelled", "declined", "all"])
    .optional(),
});

type BrandLean = {
  _id: Types.ObjectId;
  pub_id: string;
  userId: Types.ObjectId;
  name: string;
  logoUrl?: string | null;
  verified?: boolean;
  tagline?: string;
  city?: string;
  country?: string;
  website?: string;
  focusTags?: string[];
  stats?: {
    activeCampaigns?: number;
    creatorNetwork?: number;
    spendUSD?: number;
    avgEngagement?: number;
  };
};

type CreatorLean = {
  _id: Types.ObjectId;
  pub_id: string;
  name: string;
  handle: string;
  img?: string | null;
  userId: Types.ObjectId;
  bio?: string;
  city?: string;
  country?: string;
  rateUSD?: number;
  followers?: number;
  engagement?: number;
  rating?: number;
  reviewCount?: number;
  verified?: boolean;
  accounts?: Array<{
    id: string;
    platform: string;
    handle: string;
    followers?: number;
    engagementRate?: number;
    trustScore?: number;
    verified?: boolean;
  }>;
};

const publishedVisible = () => ({ published: { $ne: false } } as const);

const toBrandSummary = (brand: BrandLean, userPubById: Map<string, string>) => ({
  id: brand.pub_id,
  userId: userPubById.get(String(brand.userId)) ?? String(brand.userId),
  name: brand.name,
  logoUrl: brand.logoUrl ?? undefined,
});

const toCreatorSummary = (creator: CreatorLean) => ({
  id: creator.pub_id,
  name: creator.name,
  handle: creator.handle,
  img: creator.img ?? undefined,
});

async function fetchSubjectReputation(subject: "brand" | "creator", subjectId: string) {
  const filter = { subject, subjectId, ...publishedVisible() };
  const [summary, recent] = await Promise.all([
    ReviewModel.aggregate<{ avg: number; n: number }>([
      { $match: filter },
      { $group: { _id: null, avg: { $avg: "$scoreOverall" }, n: { $sum: 1 } } },
    ]),
    ReviewModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(4)
      .select("scoreOverall quote fromRole createdAt")
      .lean(),
  ]);
  return {
    score: summary[0]?.avg ?? 0,
    count: summary[0]?.n ?? 0,
    recentReviews: recent.map((r) => ({
      id: String((r as { _id?: unknown })._id ?? ""),
      scoreOverall: Number(r.scoreOverall ?? 0),
      quote: typeof r.quote === "string" ? r.quote : undefined,
      fromRole: r.fromRole as string,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt ?? ""),
    })),
  };
}

function toBrandDetail(
  brand: BrandLean,
  reputation: Awaited<ReturnType<typeof fetchSubjectReputation>>,
  userPubById: Map<string, string>,
) {
  const stats = brand.stats ?? {};
  return {
    ...toBrandSummary(brand, userPubById),
    verified: !!brand.verified,
    tagline: brand.tagline ?? undefined,
    city: brand.city ?? undefined,
    country: brand.country ?? undefined,
    website: brand.website ?? undefined,
    focusTags: brand.focusTags ?? [],
    stats: {
      activeCampaigns: stats.activeCampaigns ?? 0,
      creatorNetwork: stats.creatorNetwork ?? 0,
      spendUSD: stats.spendUSD ?? 0,
      avgEngagement: stats.avgEngagement ?? 0,
    },
    reputation,
  };
}

function toCreatorDetail(
  creator: CreatorLean,
  reputation: Awaited<ReturnType<typeof fetchSubjectReputation>>,
  socialAccountId?: string,
) {
  const account = socialAccountId
    ? creator.accounts?.find((a) => a.id === socialAccountId)
    : undefined;
  return {
    ...toCreatorSummary(creator),
    bio: creator.bio ?? undefined,
    city: creator.city ?? undefined,
    country: creator.country ?? undefined,
    rateUSD: creator.rateUSD ?? undefined,
    followers: creator.followers ?? undefined,
    engagement: creator.engagement ?? undefined,
    verified: !!creator.verified,
    rating: {
      score: creator.rating ?? reputation.score,
      reviewCount: creator.reviewCount ?? reputation.count,
    },
    reputation,
    placementAccount: account
      ? {
          id: account.id,
          platform: account.platform,
          handle: account.handle,
          followers: account.followers ?? 0,
          engagementRate: account.engagementRate ?? 0,
          trustScore: account.trustScore ?? 0,
          verified: !!account.verified,
        }
      : undefined,
  };
}

async function enrichContracts(
  rows: Array<{ brandId: Types.ObjectId; creatorId: Types.ObjectId } & Record<string, unknown>>,
) {
  if (!rows.length) return rows;
  const creatorIds = [...new Set(rows.map((d) => d.creatorId))];
  const brandIds = [...new Set(rows.map((d) => d.brandId))];
  const [creators, brands] = await Promise.all([
    CreatorModel.find({ _id: { $in: creatorIds } }).select("_id pub_id name handle img userId").lean(),
    BrandModel.find({ _id: { $in: brandIds } }).select("_id pub_id userId name logoUrl").lean(),
  ]);
  const creatorById = new Map(creators.map((c) => [String(c._id), c as CreatorLean]));
  const brandById = new Map(brands.map((b) => [String(b._id), b as BrandLean]));
  const userPubById = new Map(
    (
      await UserModel.find({ _id: { $in: brands.map((b) => b.userId) } })
        .select("_id pub_id")
        .lean()
    ).map((u) => [String(u._id), u.pub_id]),
  );
  return rows.map((doc) => {
    const creator = creatorById.get(String(doc.creatorId));
    const brand = brandById.get(String(doc.brandId));
    const total = Number(doc.totalAmountUSD ?? 0);
    const released = Number(doc.releasedUSD ?? 0);
    const escrowProgressPct =
      total > 0 ? Math.min(100, Math.round((released / total) * 1000) / 10) : 0;
    return {
      ...doc,
      escrowProgressPct,
      brand: brand ? toBrandSummary(brand, userPubById) : undefined,
      creator: creator ? toCreatorSummary(creator) : undefined,
    };
  });
}

async function notifyUser(
  userId: Types.ObjectId,
  payload: { title: string; body: string; link: string; type: string; contractId: string },
) {
  await publish(Topics.NotificationCreate, {
    userId,
    type: payload.type,
    title: payload.title,
    body: payload.body,
    link: payload.link,
    meta: { headerRentContractId: payload.contractId },
  });
}

async function loadContractForUser(pubId: string, authUserId: Types.ObjectId, role: string) {
  const doc = await HeaderRentContractModel.findOne({ pub_id: pubId });
  if (!doc) throw ApiError.notFound("Contract not found");

  if (role === "brand") {
    const brand = await BrandModel.findOne({ userId: authUserId }).lean();
    if (!brand || !brand._id.equals(doc.brandId)) throw ApiError.forbidden();
    return { doc, brand, creator: await CreatorModel.findById(doc.creatorId).lean() };
  }
  if (role === "creator") {
    const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
    if (!creator || !creator._id.equals(doc.creatorId)) throw ApiError.forbidden();
    return { doc, creator, brand: await BrandModel.findById(doc.brandId).lean() };
  }
  throw ApiError.forbidden();
}

headerRentRouter.post(
  "/",
  requireAuth,
  requireRole("brand"),
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createBody>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");

    const creator = await CreatorModel.findOne({ pub_id: body.creatorId }).lean();
    if (!creator) throw ApiError.notFound("Creator not found");

    if (body.socialAccountId) {
      const acc = creator.accounts?.find((a) => a.id === body.socialAccountId);
      if (!acc) throw ApiError.badRequest("Social account not found on this creator");
    }

    const startsAt = parsePartnershipDate(body.startsAt);
    const endsAt = resolveEndsAt(startsAt, body.endsAt, body.termMonths);
    if (endsAt <= startsAt) throw ApiError.badRequest("End date must be after start date");

    const termMonths =
      body.termMonths ?? Math.max(1, Math.round((endsAt.getTime() - startsAt.getTime()) / (30 * 24 * 60 * 60 * 1000)));

    const thread = await ensureBrandCreatorThread(brand._id, creator._id);

    try {
      const doc = await HeaderRentContractModel.create({
        brandId: brand._id,
        creatorId: creator._id,
        placement: body.placement,
        socialAccountId: body.socialAccountId,
        platform: body.socialAccountId
          ? creator.accounts?.find((a) => a.id === body.socialAccountId)?.platform
          : undefined,
        title: body.title,
        description: body.description ?? "",
        brandCopy: body.brandCopy ?? "",
        totalAmountUSD: body.totalAmountUSD,
        escrowHeldUSD: 0,
        releasedUSD: 0,
        status: "pending_creator",
        proposedBy: "brand",
        threadId: thread?._id,
        startsAt,
        endsAt,
        termMonths,
        autoRenew: body.autoRenew ?? false,
        renewalAt: body.autoRenew ? addMonths(endsAt, -1) : undefined,
      });

      await notifyUser(creator.userId, {
        type: "header_rent_proposed",
        title: "Header rent proposal",
        body: `${brand.name} wants to rent your ${body.placement} · $${body.totalAmountUSD.toFixed(2)} in escrow`,
        link: `/header-rent/${doc.pub_id}`,
        contractId: doc.pub_id,
      });

      res.status(201).json(doc);
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11_000) {
        throw ApiError.conflict(
          "An open header/bio rent contract already exists with this creator for that placement",
        );
      }
      throw e;
    }
  }),
);

headerRentRouter.get(
  "/",
  requireAuth,
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const filter: Record<string, unknown> = {};

    if (req.user!.role === "brand") {
      const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
      if (!brand) throw ApiError.notFound("Brand profile not found");
      filter.brandId = brand._id;
    } else if (req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (!creator) throw ApiError.notFound("Creator profile not found");
      filter.creatorId = creator._id;
    } else {
      throw ApiError.forbidden();
    }

    if (q.status && q.status !== "all") filter.status = q.status;

    const [rows, total] = await Promise.all([
      HeaderRentContractModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      HeaderRentContractModel.countDocuments(filter),
    ]);

    const data = await enrichContracts(rows as Array<{ brandId: Types.ObjectId; creatorId: Types.ObjectId }>);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

headerRentRouter.get(
  "/:id",
  requireAuth,
  validate({ params: contractIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const { doc, brand, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    const lean = doc.toObject();
    const total = lean.totalAmountUSD ?? 0;
    const released = lean.releasedUSD ?? 0;
    const escrowProgressPct =
      total > 0 ? Math.min(100, Math.round((released / total) * 1000) / 10) : 0;

    const threadId = await ensureHeaderRentContractThread({
      _id: doc._id,
      brandId: doc.brandId,
      creatorId: doc.creatorId,
      status: doc.status,
      threadId: lean.threadId,
    });

    const [brandReputation, creatorReputation, brandUser] = await Promise.all([
      brand ? fetchSubjectReputation("brand", brand.pub_id) : null,
      creator ? fetchSubjectReputation("creator", creator.pub_id) : null,
      brand ? UserModel.findById(brand.userId).select("pub_id").lean() : null,
    ]);
    const userPubById =
      brand && brandUser?.pub_id
        ? new Map([[String(brand.userId), brandUser.pub_id]])
        : new Map<string, string>();

    res.json({
      ...lean,
      threadId: threadId ?? lean.threadId,
      escrowProgressPct,
      brand:
        brand && brandReputation
          ? toBrandDetail(brand as BrandLean, brandReputation, userPubById)
          : undefined,
      creator:
        creator && creatorReputation
          ? toCreatorDetail(creator as CreatorLean, creatorReputation, lean.socialAccountId ?? undefined)
          : undefined,
    });
  }),
);

headerRentRouter.post(
  "/:id/thread",
  requireAuth,
  validate({ params: contractIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const { doc } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    const threadId = await ensureHeaderRentContractThread(doc);
    if (!threadId) {
      throw ApiError.businessRule("Messaging is not available for this contract status");
    }
    res.json({ threadId });
  }),
);

headerRentRouter.post(
  "/:id/accept",
  requireAuth,
  requireRole("creator"),
  validate({ params: contractIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const { doc, brand, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    if (doc.status !== "pending_creator") {
      throw ApiError.businessRule("Only pending contracts can be accepted");
    }
    if (!brand || !creator) throw ApiError.internal("Parties not found");

    const amount = doc.totalAmountUSD;
    await lockBrandEscrowForHeaderRent({
      brandUserId: brand.userId,
      contractId: doc.pub_id,
      amountUSD: amount,
      title: doc.title,
    });

    doc.status = "active";
    doc.escrowHeldUSD = amount;
    doc.fundedAt = new Date();
    const threadId = await ensureHeaderRentContractThread(doc);
    if (threadId) doc.threadId = threadId;
    await doc.save();

    await notifyUser(brand.userId, {
      type: "header_rent_accepted",
      title: "Header rent accepted",
      body: `${creator.name} accepted · $${amount.toFixed(2)} held in escrow`,
      link: `/header-rent/${doc._id}`,
      contractId: doc.pub_id,
    });

    res.json(doc);
  }),
);

headerRentRouter.post(
  "/:id/decline",
  requireAuth,
  requireRole("creator"),
  validate({ params: contractIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const { doc, brand, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    if (doc.status !== "pending_creator") {
      throw ApiError.businessRule("Only pending contracts can be declined");
    }
    doc.status = "declined";
    await doc.save();

    if (brand) {
      await notifyUser(brand.userId, {
        type: "header_rent_declined",
        title: "Header rent declined",
        body: `${creator?.name ?? "Creator"} declined your proposal`,
        link: `/header-rent/${doc.pub_id}`,
        contractId: doc.pub_id,
      });
    }
    res.json(doc);
  }),
);

headerRentRouter.post(
  "/:id/cancel",
  requireAuth,
  requireRole("brand"),
  validate({ params: contractIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const { doc, brand, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    if (!brand) throw ApiError.notFound();

    if (doc.status === "pending_creator") {
      doc.status = "cancelled";
      await doc.save();
    } else if (doc.status === "active" || doc.status === "suspended") {
      const refund = doc.escrowHeldUSD ?? 0;
      if (refund > 0) {
        await refundHeaderRentEscrow({
          brandUserId: brand.userId,
          contractId: doc.pub_id,
          amountUSD: refund,
          title: doc.title,
          reason: "cancel",
        });
        doc.escrowHeldUSD = 0;
      }
      doc.status = "cancelled";
      await doc.save();
      if (creator) {
        await notifyUser(creator.userId, {
          type: "header_rent_cancelled",
          title: "Header rent ended",
          body: `${brand.name} cancelled the contract`,
          link: `/header-rent/${doc._id}`,
          contractId: doc.pub_id,
        });
      }
    } else {
      throw ApiError.businessRule("Contract cannot be cancelled in its current state");
    }

    res.json(doc);
  }),
);

headerRentRouter.post(
  "/:id/suspend",
  requireAuth,
  requireRole("brand"),
  validate({ params: contractIdParams, body: suspendBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const body = req.body as z.infer<typeof suspendBody>;
    const { doc, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    if (doc.status !== "active") throw ApiError.businessRule("Only active contracts can be suspended");

    doc.status = "suspended";
    doc.suspendedAt = new Date();
    doc.suspendReason = body.reason?.trim() ?? "";
    await doc.save();

    if (creator) {
      await notifyUser(creator.userId, {
        type: "header_rent_suspended",
        title: "Header rent suspended",
        body: "Brand paused the placement — escrow funds remain held",
        link: `/header-rent/${doc.pub_id}`,
        contractId: doc.pub_id,
      });
    }
    res.json(doc);
  }),
);

headerRentRouter.post(
  "/:id/resume",
  requireAuth,
  requireRole("brand"),
  validate({ params: contractIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const { doc, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    if (doc.status !== "suspended") throw ApiError.businessRule("Only suspended contracts can be resumed");

    doc.status = "active";
    doc.suspendedAt = undefined;
    doc.suspendReason = undefined;
    await doc.save();

    if (creator) {
      await notifyUser(creator.userId, {
        type: "header_rent_resumed",
        title: "Header rent resumed",
        body: "Brand reactivated your header/bio placement",
        link: `/header-rent/${doc.pub_id}`,
        contractId: doc.pub_id,
      });
    }
    res.json(doc);
  }),
);

headerRentRouter.post(
  "/:id/release",
  requireAuth,
  requireRole("brand"),
  validate({ params: contractIdParams, body: releaseBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const body = req.body as z.infer<typeof releaseBody>;
    const { doc, brand, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    if (!brand || !creator) throw ApiError.notFound();

    if (doc.status !== "active" && doc.status !== "suspended") {
      throw ApiError.businessRule("Funds can only be released while the contract is active or suspended");
    }

    const held = doc.escrowHeldUSD ?? 0;
    if (held <= 0) throw ApiError.businessRule("No escrow funds left to release");

    const amount = body.amountUSD ?? held;
    if (amount > held + 0.001) {
      throw ApiError.businessRule(`Cannot release more than escrow balance ($${held.toFixed(2)})`);
    }
    if (amount < 0.01) throw ApiError.badRequest("Release amount must be at least $0.01");

    const releaseId = newId("hrl");
    await releaseHeaderRentEscrow({
      creatorUserId: creator.userId,
      contractId: doc.pub_id,
      amountUSD: amount,
      title: doc.title,
      releaseId,
    });

    doc.escrowHeldUSD = Math.round((held - amount) * 100) / 100;
    doc.releasedUSD = Math.round(((doc.releasedUSD ?? 0) + amount) * 100) / 100;
    doc.releases.push({
      id: releaseId,
      amountUSD: amount,
      releasedAt: new Date(),
      releasedByUserId: req.user!.sub,
      note: body.note?.trim(),
    });

    if (doc.escrowHeldUSD <= 0) {
      doc.status = "completed";
      doc.escrowHeldUSD = 0;
    }
    await doc.save();

    await notifyUser(creator.userId, {
      type: "header_rent_released",
      title: "Header rent payout",
      body: `$${amount.toFixed(2)} released to your wallet`,
      link: `/header-rent/${doc._id}`,
      contractId: doc.pub_id,
    });

    res.json(doc);
  }),
);

headerRentRouter.post(
  "/:id/renew",
  requireAuth,
  requireRole("brand"),
  validate({ params: contractIdParams, body: renewBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof contractIdParams>;
    const body = req.body as z.infer<typeof renewBody>;
    const { doc, brand, creator } = await loadContractForUser(id, req.authUserId!, req.user!.role);
    if (!brand) throw ApiError.notFound();

    if (!["active", "suspended", "completed"].includes(doc.status)) {
      throw ApiError.businessRule("Contract cannot be renewed in its current state");
    }

    const months = body.termMonths ?? doc.termMonths ?? 1;
    const baseEnd = doc.endsAt && doc.endsAt > new Date() ? doc.endsAt : new Date();
    doc.endsAt = addMonths(baseEnd, months);
    doc.termMonths = months;
    doc.renewalAt = doc.autoRenew ? addMonths(doc.endsAt, -1) : undefined;

    const extra = body.additionalAmountUSD ?? 0;
    if (extra > 0) {
      const topUpId = newId("hrt");
      await addBrandEscrowForHeaderRent({
        brandUserId: brand.userId,
        contractId: doc.pub_id,
        amountUSD: extra,
        title: doc.title,
        topUpId,
      });
      doc.totalAmountUSD = Math.round((doc.totalAmountUSD + extra) * 100) / 100;
      doc.escrowHeldUSD = Math.round(((doc.escrowHeldUSD ?? 0) + extra) * 100) / 100;
      if (doc.status === "completed") doc.status = "active";
    }

    await doc.save();

    if (creator) {
      await notifyUser(creator.userId, {
        type: "header_rent_renewed",
        title: "Header rent renewed",
        body: extra > 0 ? `Term extended · $${extra.toFixed(2)} added to escrow` : "Contract term extended",
        link: `/header-rent/${doc.pub_id}`,
        contractId: doc.pub_id,
      });
    }

    res.json(doc);
  }),
);
