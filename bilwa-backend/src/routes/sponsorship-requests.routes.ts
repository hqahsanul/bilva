import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  CreatorModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  requireRole,
  SponsorshipRequestModel,
  Topics,
  validate,
} from "../lib/index.js";
import { ensureSponsorshipThread } from "../lib/collaboration/sponsorship-thread.js";
import {
  postSponsorshipOfferMessage,
  syncSponsorshipMessageStatus,
} from "../lib/collaboration/sponsorship-thread-message.js";
import { settleSponsorshipOnAccept } from "../lib/wallet/sponsorship-escrow.js";

export const sponsorshipRequestsRouter = Router();

const requestIdParams = z.object({
  id: z.string().regex(/^spr_[A-Za-z0-9]+$/).max(64),
});

const createBody = z.object({
  creatorId: z.string().regex(/^cre_[A-Za-z0-9]+$/),
  title: z.string().min(1).max(200),
  message: z.string().min(1).max(5000),
  amountUSD: z.number().min(1),
});

const respondBody = z.object({
  responseMessage: z.string().max(2000).optional(),
});

const listQuery = paginationQuerySchema.extend({
  status: z.enum(["pending", "accepted", "declined", "cancelled", "all"]).optional(),
});

type BrandLean = {
  _id: Types.ObjectId;
  pub_id: string;
  userId: Types.ObjectId;
  name: string;
  logoUrl?: string | null;
  verified?: boolean;
  tagline?: string;
};

type CreatorLean = {
  _id: Types.ObjectId;
  pub_id: string;
  userId: Types.ObjectId;
  name: string;
  handle: string;
  img?: string | null;
  verified?: boolean;
  followers?: number;
  engagement?: number;
  rating?: number;
};

const toBrandSummary = (b: BrandLean) => ({
  id: b.pub_id,
  name: b.name,
  logoUrl: b.logoUrl ?? null,
  verified: !!b.verified,
  tagline: b.tagline ?? "",
});

const toCreatorSummary = (c: CreatorLean) => ({
  id: c.pub_id,
  name: c.name,
  handle: c.handle,
  img: c.img ?? null,
  verified: !!c.verified,
  followers: c.followers ?? 0,
  engagement: c.engagement ?? 0,
  rating: c.rating ?? 0,
});

const amountFor = (doc: { amountUSD?: number; proposedBudgetUSD?: number }) =>
  doc.amountUSD ?? doc.proposedBudgetUSD ?? 0;

type SponsorshipDocRow = {
  _id: Types.ObjectId;
  pub_id: string;
  brandId: Types.ObjectId;
  creatorId: Types.ObjectId;
  title: string;
  message: string;
  amountUSD?: number;
  proposedBudgetUSD?: number;
  status: string;
  threadId?: Types.ObjectId | null;
  responseMessage?: string | null;
  paidAt?: Date | null;
  respondedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
};

const mapRequest = (
  doc: SponsorshipDocRow,
  brand?: BrandLean,
  creator?: CreatorLean,
) => ({
  id: doc.pub_id,
  brandId: brand?.pub_id ?? String(doc.brandId),
  creatorId: creator?.pub_id ?? String(doc.creatorId),
  title: doc.title,
  message: doc.message,
  amountUSD: amountFor(doc),
  status: doc.status,
  threadId: doc.threadId ?? null,
  responseMessage: doc.responseMessage ?? null,
  paidAt: doc.paidAt ?? null,
  respondedAt: doc.respondedAt ?? null,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
  brand: brand ? toBrandSummary(brand) : undefined,
  creator: creator ? toCreatorSummary(creator) : undefined,
});

async function enrichRequests(rows: SponsorshipDocRow[]) {
  const brandIds = [...new Set(rows.map((r) => r.brandId))];
  const creatorIds = [...new Set(rows.map((r) => r.creatorId))];
  const [brands, creators] = await Promise.all([
    BrandModel.find({ _id: { $in: brandIds } }).lean(),
    CreatorModel.find({ _id: { $in: creatorIds } }).lean(),
  ]);
  const brandMap = new Map(brands.map((b) => [String(b._id), b as BrandLean]));
  const creatorMap = new Map(creators.map((c) => [String(c._id), c as CreatorLean]));
  return rows.map((r) => mapRequest(r, brandMap.get(String(r.brandId)), creatorMap.get(String(r.creatorId))));
}

/** Brand: send a one-time sponsorship offer to a creator. */
sponsorshipRequestsRouter.post(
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

    try {
      const doc = await SponsorshipRequestModel.create({
        brandId: brand._id,
        creatorId: creator._id,
        proposedBy: "brand",
        title: body.title,
        message: body.message,
        amountUSD: body.amountUSD,
        status: "pending",
      });

      const thread = await ensureSponsorshipThread({
        requestId: doc._id,
        brandId: brand._id,
        creatorId: creator._id,
        title: body.title,
        amountUSD: body.amountUSD,
      });
      if (!thread) throw ApiError.internal("Could not open sponsorship chat");

      doc.threadId = thread._id;
      await doc.save();

      await postSponsorshipOfferMessage({
        threadId: thread._id,
        brandUserId: brand.userId,
        requestId: doc.pub_id,
        title: body.title,
        message: body.message,
        amountUSD: body.amountUSD,
      });
      await publish(Topics.NotificationCreate, {
        userId: creator.userId,
        type: "sponsorship_offer",
        title: "Sponsorship offer",
        body: `${brand.name} offered $${body.amountUSD.toLocaleString()} — ${body.title}`,
        link: `/inbox/${thread._id}`,
        meta: { requestId: doc._id, brandId: brand._id, threadId: thread._id },
      });
      const [mapped] = await enrichRequests([doc.toObject() as SponsorshipDocRow]);
      res.status(201).json(mapped);
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11_000) {
        throw ApiError.conflict("A pending sponsorship offer already exists for this creator");
      }
      throw e;
    }
  }),
);

/** Brand: list offers they sent. */
sponsorshipRequestsRouter.get(
  "/sent",
  requireAuth,
  requireRole("brand"),
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const filter: Record<string, unknown> = { brandId: brand._id, proposedBy: "brand" };
    if (q.status && q.status !== "all") filter.status = q.status;
    const [data, total] = await Promise.all([
      SponsorshipRequestModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      SponsorshipRequestModel.countDocuments(filter),
    ]);
    res.json({ data: await enrichRequests(data as SponsorshipDocRow[]), meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

/** Creator: pending offers from brands. */
sponsorshipRequestsRouter.get(
  "/incoming",
  requireAuth,
  requireRole("creator"),
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const filter = { creatorId: creator._id, status: "pending", proposedBy: "brand" };
    const [data, total] = await Promise.all([
      SponsorshipRequestModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      SponsorshipRequestModel.countDocuments(filter),
    ]);
    res.json({ data: await enrichRequests(data as SponsorshipDocRow[]), meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

/** Creator: all sponsorship offers received. */
sponsorshipRequestsRouter.get(
  "/me",
  requireAuth,
  requireRole("creator"),
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const filter: Record<string, unknown> = { creatorId: creator._id, proposedBy: "brand" };
    if (q.status && q.status !== "all") filter.status = q.status;
    const [data, total] = await Promise.all([
      SponsorshipRequestModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      SponsorshipRequestModel.countDocuments(filter),
    ]);
    res.json({ data: await enrichRequests(data as SponsorshipDocRow[]), meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

sponsorshipRequestsRouter.get(
  "/:id",
  requireAuth,
  validate({ params: requestIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof requestIdParams>;
    const doc = await SponsorshipRequestModel.findOne({ pub_id: id }).lean();
    if (!doc) throw ApiError.notFound("Offer not found");

    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    const isBrand = brand && doc.brandId.equals(brand._id);
    const isCreator = creator && doc.creatorId.equals(creator._id);
    if (!isBrand && !isCreator) throw ApiError.forbidden("Not allowed");

    const [mapped] = await enrichRequests([doc as SponsorshipDocRow]);
    res.json(mapped);
  }),
);

/** Creator: accept offer — one-time payment from brand wallet to creator. */
sponsorshipRequestsRouter.post(
  "/:id/accept",
  requireAuth,
  requireRole("creator"),
  validate({ params: requestIdParams, body: respondBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof requestIdParams>;
    const body = req.body as z.infer<typeof respondBody>;
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const reqDoc = await SponsorshipRequestModel.findOne({
      pub_id: id,
      creatorId: creator._id,
      status: "pending",
    });
    if (!reqDoc) throw ApiError.notFound("Offer not found");

    const brand = await BrandModel.findById(reqDoc.brandId).lean();
    if (!brand) throw ApiError.notFound("Brand not found");

    const amount = amountFor(reqDoc);
    await settleSponsorshipOnAccept({
      brandUserId: brand.userId,
      creatorUserId: creator.userId,
      requestId: reqDoc.pub_id,
      amountUSD: amount,
      title: reqDoc.title,
    });

    reqDoc.status = "accepted";
    reqDoc.paidAt = new Date();
    reqDoc.respondedAt = new Date();
    if (body.responseMessage?.trim()) reqDoc.responseMessage = body.responseMessage.trim();
    await reqDoc.save();
    await syncSponsorshipMessageStatus(reqDoc.pub_id, "accepted");

    const inboxLink = reqDoc.threadId ? `/inbox/${reqDoc.threadId}` : "/sponsorship";
    await publish(Topics.NotificationCreate, {
      userId: brand.userId,
      type: "sponsorship_accepted",
      title: "Sponsorship accepted",
      body: `${creator.name} accepted your offer — $${amount.toLocaleString()} paid`,
      link: inboxLink,
      meta: { requestId: reqDoc._id, threadId: reqDoc.threadId },
    });

    const [mapped] = await enrichRequests([reqDoc.toObject() as SponsorshipDocRow]);
    res.json(mapped);
  }),
);

/** Creator: decline offer. */
sponsorshipRequestsRouter.post(
  "/:id/decline",
  requireAuth,
  requireRole("creator"),
  validate({ params: requestIdParams, body: respondBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof requestIdParams>;
    const body = req.body as z.infer<typeof respondBody>;
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const reqDoc = await SponsorshipRequestModel.findOne({
      pub_id: id,
      creatorId: creator._id,
      status: "pending",
    });
    if (!reqDoc) throw ApiError.notFound("Offer not found");

    reqDoc.status = "declined";
    reqDoc.respondedAt = new Date();
    if (body.responseMessage?.trim()) reqDoc.responseMessage = body.responseMessage.trim();
    await reqDoc.save();
    await syncSponsorshipMessageStatus(reqDoc.pub_id, "declined");

    const brand = await BrandModel.findById(reqDoc.brandId).lean();
    if (brand) {
      const inboxLink = reqDoc.threadId ? `/inbox/${reqDoc.threadId}` : "/sponsorship";
      await publish(Topics.NotificationCreate, {
        userId: brand.userId,
        type: "sponsorship_declined",
        title: "Sponsorship declined",
        body: `${creator.name} declined your offer`,
        link: inboxLink,
        meta: { requestId: reqDoc._id, threadId: reqDoc.threadId },
      });
    }

    const [mapped] = await enrichRequests([reqDoc.toObject() as SponsorshipDocRow]);
    res.json(mapped);
  }),
);

/** Brand: cancel a pending offer. */
sponsorshipRequestsRouter.post(
  "/:id/cancel",
  requireAuth,
  requireRole("brand"),
  validate({ params: requestIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof requestIdParams>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const reqDoc = await SponsorshipRequestModel.findOne({
      pub_id: id,
      brandId: brand._id,
      status: "pending",
    });
    if (!reqDoc) throw ApiError.notFound("Offer not found");

    reqDoc.status = "cancelled";
    reqDoc.respondedAt = new Date();
    await reqDoc.save();
    await syncSponsorshipMessageStatus(reqDoc.pub_id, "cancelled");

    const creator = await CreatorModel.findById(reqDoc.creatorId).lean();
    if (creator) {
      const inboxLink = reqDoc.threadId ? `/inbox/${reqDoc.threadId}` : "/sponsorship";
      await publish(Topics.NotificationCreate, {
        userId: creator.userId,
        type: "sponsorship_cancelled",
        title: "Offer withdrawn",
        body: `${brand.name} cancelled their sponsorship offer`,
        link: inboxLink,
        meta: { requestId: reqDoc._id, threadId: reqDoc.threadId },
      });
    }

    const [mapped] = await enrichRequests([reqDoc.toObject() as SponsorshipDocRow]);
    res.json(mapped);
  }),
);
