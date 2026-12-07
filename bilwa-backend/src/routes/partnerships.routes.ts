import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  BrandPartnershipModel,
  buildPaginationMeta,
  CreatorModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  requireRole,
  Topics,
  UserModel,
  validate,
} from "../lib/index.js";
import { ensureBrandCreatorThread } from "../lib/collaboration/partnership-thread.js";
import { addMonths, parsePartnershipDate, resolveEndsAt } from "../lib/partnership/terms.js";

export const partnershipsRouter = Router();

const partnershipIdParams = z.object({
  id: z.string().regex(/^bpt_[A-Za-z0-9]+$/).max(64),
});

const createBody = z
  .object({
    creatorId: z.string().regex(/^cre_[A-Za-z0-9]+$/),
    title: z.string().min(1).max(200),
    description: z.string().max(10_000).optional(),
    amountUSD: z.number().min(1),
    startsAt: z.string().min(1),
    endsAt: z.string().optional(),
    termMonths: z.number().int().min(1).max(120).optional(),
    autoRenew: z.boolean().optional(),
    partnershipType: z.enum(["standard", "ambassador", "affiliate"]).default("standard"),
  })
  .refine((b) => !!(b.endsAt?.trim() || b.termMonths), {
    message: "Provide an end date or term length in months",
  });

const patchBody = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(10_000).optional(),
  amountUSD: z.number().min(1).optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().nullable().optional(),
  termMonths: z.number().int().min(1).max(120).optional(),
  autoRenew: z.boolean().optional(),
});

const listQuery = paginationQuerySchema.extend({
  status: z.enum(["pending", "active", "paused", "ended", "all"]).optional(),
});

type BrandLean = { _id: Types.ObjectId; pub_id: string; userId: Types.ObjectId; name: string; logoUrl?: string | null };
type CreatorLean = { _id: Types.ObjectId; pub_id: string; name: string; handle: string; img?: string | null; userId?: Types.ObjectId };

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

async function enrichPartnershipsList(
  rows: Array<{ brandId: Types.ObjectId; creatorId: Types.ObjectId } & Record<string, unknown>>,
) {
  if (rows.length === 0) return rows;
  const creatorIds = [...new Set(rows.map((d) => d.creatorId))];
  const brandIds = [...new Set(rows.map((d) => d.brandId))];
  const [creators, brands] = await Promise.all([
    CreatorModel.find({ _id: { $in: creatorIds } })
      .select("_id pub_id name handle img")
      .lean(),
    BrandModel.find({ _id: { $in: brandIds } })
      .select("_id pub_id userId name logoUrl")
      .lean(),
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
    return {
      ...doc,
      brand: brand ? toBrandSummary(brand, userPubById) : undefined,
      creator: creator ? toCreatorSummary(creator) : undefined,
    };
  });
}

async function loadBrandPartnership(pubId: string, brandId: Types.ObjectId) {
  const doc = await BrandPartnershipModel.findOne({ pub_id: pubId, brandId });
  if (!doc) throw ApiError.notFound("Partnership not found");
  return doc;
}

async function notifyCreator(
  creatorId: Types.ObjectId,
  payload: { title: string; body: string; link: string; type: string; partnershipId: Types.ObjectId },
) {
  const creator = await CreatorModel.findById(creatorId).lean();
  if (!creator) return;
  await publish(Topics.NotificationCreate, {
    userId: creator.userId,
    type: payload.type,
    title: payload.title,
    body: payload.body,
    link: payload.link,
    meta: { partnershipId: payload.partnershipId },
  });
}

partnershipsRouter.post(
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

    const startsAt = parsePartnershipDate(body.startsAt);
    const endsAt = resolveEndsAt(startsAt, body.endsAt, body.termMonths);
    if (endsAt <= startsAt) throw ApiError.badRequest("End date must be after start date");

    const termMonths = body.termMonths ?? Math.max(1, Math.round((endsAt.getTime() - startsAt.getTime()) / (30 * 24 * 60 * 60 * 1000)));

    try {
      const doc = await BrandPartnershipModel.create({
        brandId: brand._id,
        creatorId: creator._id,
        title: body.title,
        description: body.description ?? "",
        amountUSD: body.amountUSD,
        termMonths,
        partnershipType: body.partnershipType,
        status: "pending",
        proposedBy: "brand",
        startsAt,
        endsAt,
        autoRenew: body.autoRenew ?? false,
        renewalAt: body.autoRenew ? addMonths(endsAt, -1) : undefined,
      });
      await notifyCreator(creator._id, {
        type: "partnership_proposed",
        title: "Partnership proposal",
        body: `${brand.name} proposed a partnership · ${fmtUsd(body.amountUSD)}`,
        link: `/partnerships/${doc.pub_id}`,
        partnershipId: doc._id,
      });
      res.status(201).json(doc);
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11_000) {
        throw ApiError.conflict("An active or pending partnership already exists with this creator");
      }
      throw e;
    }
  }),
);

partnershipsRouter.get(
  "/",
  requireAuth,
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const filter: Record<string, unknown> = {};
    if (q.status && q.status !== "all") filter.status = q.status;

    if (req.user!.role === "brand") {
      const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
      if (!brand) throw ApiError.notFound("Brand profile not found");
      filter.brandId = brand._id;
    } else {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (!creator) throw ApiError.notFound("Creator profile not found");
      filter.creatorId = creator._id;
    }

    const [data, total] = await Promise.all([
      BrandPartnershipModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      BrandPartnershipModel.countDocuments(filter),
    ]);
    const enriched = await enrichPartnershipsList(data);
    res.json({ data: enriched, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

partnershipsRouter.get(
  "/:id",
  requireAuth,
  validate({ params: partnershipIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof partnershipIdParams>;
    const doc = await BrandPartnershipModel.findOne({ pub_id: id }).lean();
    if (!doc) throw ApiError.notFound("Partnership not found");
    await assertPartnershipParticipant(doc, req.authUserId!, req.user!.role);
    const [brand, creator, brandUser] = await Promise.all([
      BrandModel.findById(doc.brandId).lean(),
      CreatorModel.findById(doc.creatorId).lean(),
      BrandModel.findById(doc.brandId).select("userId").lean().then(async (b) =>
        b ? UserModel.findById(b.userId).select("pub_id").lean() : null,
      ),
    ]);
    const userPubById = brand && brandUser?.pub_id
      ? new Map([[String(brand.userId), brandUser.pub_id]])
      : new Map<string, string>();
    res.json({
      ...doc,
      brand: brand ? toBrandSummary(brand as BrandLean, userPubById) : undefined,
      creator: creator ? toCreatorSummary(creator as CreatorLean) : undefined,
    });
  }),
);

partnershipsRouter.patch(
  "/:id",
  requireAuth,
  requireRole("brand"),
  validate({ params: partnershipIdParams, body: patchBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof partnershipIdParams>;
    const body = req.body as z.infer<typeof patchBody>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const doc = await loadBrandPartnership(id, brand._id);
    if (doc.status !== "pending") {
      throw ApiError.businessRule("Only pending proposals can be edited");
    }

    if (body.title !== undefined) doc.title = body.title;
    if (body.description !== undefined) doc.description = body.description;
    if (body.amountUSD !== undefined) doc.amountUSD = body.amountUSD;
    if (body.autoRenew !== undefined) doc.autoRenew = body.autoRenew;

    let startsAt = doc.startsAt ?? new Date();
    if (body.startsAt) startsAt = parsePartnershipDate(body.startsAt);
    doc.startsAt = startsAt;

    if (body.endsAt !== undefined || body.termMonths !== undefined) {
      const endsAt =
        body.endsAt === null
          ? resolveEndsAt(startsAt, undefined, body.termMonths ?? doc.termMonths)
          : resolveEndsAt(startsAt, body.endsAt ?? undefined, body.termMonths ?? doc.termMonths);
      if (endsAt <= startsAt) throw ApiError.badRequest("End date must be after start date");
      doc.endsAt = endsAt;
      if (body.termMonths !== undefined) doc.termMonths = body.termMonths;
    }

    if (doc.autoRenew && doc.endsAt) doc.renewalAt = addMonths(doc.endsAt, -1);
    else if (!doc.autoRenew) doc.renewalAt = undefined;

    await doc.save();
    res.json(doc);
  }),
);

partnershipsRouter.post(
  "/:id/renew",
  requireAuth,
  requireRole("brand"),
  validate({ params: partnershipIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof partnershipIdParams>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const doc = await loadBrandPartnership(id, brand._id);
    if (doc.status !== "active" && doc.status !== "paused") {
      throw ApiError.businessRule("Only active partnerships can be renewed");
    }

    const now = new Date();
    const months = doc.termMonths ?? 12;
    const base = doc.endsAt && doc.endsAt > now ? doc.endsAt : now;
    doc.endsAt = addMonths(base, months);
    doc.status = "active";
    doc.renewalAt = doc.autoRenew ? addMonths(doc.endsAt, -1) : undefined;
    await doc.save();

    await notifyCreator(doc.creatorId, {
      type: "partnership_renewed",
      title: "Partnership renewed",
      body: `${brand.name} renewed your partnership through ${fmtDate(doc.endsAt)}`,
      link: `/partnerships/${doc.pub_id}`,
      partnershipId: doc._id,
    });

    res.json(doc);
  }),
);

partnershipsRouter.post(
  "/:id/cancel",
  requireAuth,
  requireRole("brand"),
  validate({ params: partnershipIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof partnershipIdParams>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const doc = await loadBrandPartnership(id, brand._id);
    if (!["pending", "active", "paused"].includes(doc.status)) {
      throw ApiError.businessRule("This partnership is already ended");
    }

    const wasPending = doc.status === "pending";
    doc.status = "ended";
    doc.autoRenew = false;
    doc.renewalAt = undefined;
    if (!doc.respondedAt && !wasPending) doc.respondedAt = new Date();
    await doc.save();

    await notifyCreator(doc.creatorId, {
      type: wasPending ? "partnership_withdrawn" : "partnership_cancelled",
      title: wasPending ? "Proposal withdrawn" : "Partnership cancelled",
      body: wasPending
        ? `${brand.name} withdrew the partnership proposal`
        : `${brand.name} cancelled the partnership`,
      link: `/partnerships/${doc.pub_id}`,
      partnershipId: doc._id,
    });

    res.json(doc);
  }),
);

partnershipsRouter.post(
  "/:id/accept",
  requireAuth,
  requireRole("creator"),
  validate({ params: partnershipIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof partnershipIdParams>;
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const doc = await BrandPartnershipModel.findOne({ pub_id: id, creatorId: creator._id, status: "pending" });
    if (!doc) throw ApiError.notFound("Partnership proposal not found");

    const thread = await ensureBrandCreatorThread(doc.brandId, doc.creatorId);
    doc.status = "active";
    doc.respondedAt = new Date();
    if (thread) doc.threadId = thread._id;
    if (!doc.startsAt) doc.startsAt = new Date();
    await doc.save();

    const brand = await BrandModel.findById(doc.brandId).lean();
    if (brand) {
      await publish(Topics.NotificationCreate, {
        userId: brand.userId,
        type: "partnership_accepted",
        title: "Partnership accepted",
        body: `${creator.name} accepted your partnership`,
        link: `/partnerships/${doc.pub_id}`,
        meta: { partnershipId: doc._id },
      });
    }
    res.json(doc);
  }),
);

partnershipsRouter.post(
  "/:id/decline",
  requireAuth,
  requireRole("creator"),
  validate({ params: partnershipIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof partnershipIdParams>;
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const doc = await BrandPartnershipModel.findOne({ pub_id: id, creatorId: creator._id, status: "pending" });
    if (!doc) throw ApiError.notFound("Partnership proposal not found");
    doc.status = "ended";
    doc.respondedAt = new Date();
    await doc.save();
    res.json(doc);
  }),
);

function fmtUsd(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

async function assertPartnershipParticipant(
  doc: { brandId: Types.ObjectId; creatorId: Types.ObjectId },
  authUserId: Types.ObjectId,
  role: string,
) {
  if (role === "brand") {
    const brand = await BrandModel.findOne({ userId: authUserId }).lean();
    if (brand?._id.equals(doc.brandId)) return;
  } else {
    const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
    if (creator?._id.equals(doc.creatorId)) return;
  }
  throw ApiError.forbidden();
}
