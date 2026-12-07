import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  CreatorModel,
  GiftedApplicationModel,
  GiftedListingModel,
  GIFTED_CATEGORIES,
  paginationQuerySchema,
  requireAuth,
  requireRole,
  validate,
} from "../lib/index.js";
import { newId } from "../lib/utils/id.js";
import { computeGiftedListingFee } from "../lib/gifted/listingFee.js";
import { debitGiftedListingFee } from "../lib/wallet/giftedListingFee.js";
import {
  buildGiftedQrPayload,
  generateGiftedCheckInCode,
  verifyGiftedQrPayload,
} from "../lib/utils/gifted-qr.js";

export const giftedRouter = Router();

const listingIdParams = z.object({
  id: z.string().regex(/^gft_[A-Za-z0-9]+$/).max(64),
});

const applicationIdParams = z.object({
  id: z.string().regex(/^gfa_[A-Za-z0-9]+$/).max(64),
});

const criteriaBody = z.object({
  minFollowersIG: z.number().min(0).optional(),
  minFollowersTT: z.number().min(0).optional(),
  minFollowersYT: z.number().min(0).optional(),
  countries: z.array(z.string().max(8)).optional(),
  states: z.array(z.string().max(120)).optional(),
  cities: z.array(z.string().max(120)).optional(),
  niches: z.array(z.string().max(80)).optional(),
  verifiedOnly: z.boolean().optional(),
  minEngagementPct: z.number().min(0).max(100).optional(),
  language: z.string().max(32).optional(),
});

const availabilityBody = z.object({
  days: z.array(z.number().int().min(0).max(6)).min(1),
  startTime: z.string().max(8),
  endTime: z.string().max(8),
  bays: z.number().int().min(0).optional(),
  note: z.string().max(500).optional(),
});

const createBody = z.object({
  businessName: z.string().min(1).max(200),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(5000),
  category: z.enum(GIFTED_CATEGORIES),
  address: z.string().min(1).max(500),
  city: z.string().min(1).max(120),
  state: z.string().max(120).optional(),
  country: z.string().min(2).max(8),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  parkingInfo: z.string().max(1000).optional(),
  keyFacts: z.array(z.string().max(140)).max(10).optional(),
  talkingPoints: z.array(z.string().max(140)).max(10).optional(),
  availability: availabilityBody,
  offerValueUSD: z.number().min(0),
  acceptanceCap: z.number().int().min(1).max(100).optional(),
  expiresInDays: z.number().int().min(7).max(90).optional(),
  reviewDueDays: z.number().int().min(7).max(60).optional(),
  featured: z.boolean().optional(),
  verifiedOnly: z.boolean().optional(),
  premiumTier: z.boolean().optional(),
  criteria: criteriaBody.optional(),
  imageUrl: z.string().url().max(2000).optional(),
});

const feePreviewBody = z.object({
  featured: z.boolean().optional(),
  verifiedOnly: z.boolean().optional(),
  premiumTier: z.boolean().optional(),
  acceptanceCap: z.number().int().min(1).max(100).optional(),
});

const browseQuery = paginationQuerySchema.extend({
  q: z.string().max(200).optional(),
  category: z.enum(GIFTED_CATEGORIES).optional(),
  city: z.string().max(120).optional(),
  country: z.string().max(8).optional(),
  featured: z.enum(["true", "false"]).optional(),
});

const claimBody = z.object({
  scheduledFor: z.string().datetime().optional(),
});

const scanBody = z.object({
  qrToken: z.string().min(4).max(512),
});

const resolveApplicationFromScanInput = async (raw: string) => {
  const trimmed = raw.trim();
  const verified = verifyGiftedQrPayload(trimmed);
  if (verified) {
    const app = await GiftedApplicationModel.findOne({
      pub_id: verified.applicationId,
      qrToken: verified.checkInCode,
      status: "accepted",
    }).lean();
    if (app) return app;
  }
  return GiftedApplicationModel.findOne({ qrToken: trimmed, status: "accepted" }).lean();
};

const toApplicationPayload = (app: {
  pub_id: string;
  qrToken: string;
  scheduledFor?: Date | null;
  scannedAt?: Date | null;
  createdAt?: Date;
}) => ({
  id: app.pub_id,
  qrToken: app.qrToken,
  qrPayload: buildGiftedQrPayload(app.pub_id, app.qrToken),
  scheduledFor: app.scheduledFor?.toISOString() ?? null,
  scannedAt: app.scannedAt?.toISOString() ?? null,
  createdAt: (app.createdAt ?? new Date()).toISOString(),
});

const patchListingBody = z.object({
  action: z.enum(["close", "extend", "relist"]),
  extraDays: z.number().int().min(1).max(90).optional(),
});

type BrandLean = {
  _id: Types.ObjectId;
  pub_id: string;
  userId: Types.ObjectId;
  name: string;
  logoUrl?: string | null;
  verified?: boolean;
  city?: string;
  country?: string;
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
  country?: string;
  city?: string;
  category?: string;
  tags?: string[];
  accounts?: Array<{ platform: string; followers?: number; engagementRate?: number; verified?: boolean }>;
};

type ListingDoc = {
  _id: Types.ObjectId;
  pub_id: string;
  brandId: Types.ObjectId;
  businessName: string;
  title: string;
  description: string;
  category: string;
  address: string;
  city: string;
  state?: string;
  country: string;
  lat: number;
  lng: number;
  parkingInfo?: string;
  keyFacts?: string[];
  talkingPoints?: string[];
  availability?: {
    days: number[];
    startTime: string;
    endTime: string;
    bays?: number;
    note?: string;
  };
  offerValueUSD: number;
  acceptanceCap: number;
  expiresAt: Date;
  reviewDueDays: number;
  featured: boolean;
  featuredUntil?: Date | null;
  verifiedOnly: boolean;
  premiumTier: boolean;
  criteria?: Record<string, unknown>;
  amountPaidUSD?: number;
  status: string;
  views: number;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
};

const toBrandSummary = (b: BrandLean | null | undefined) =>
  b
    ? {
        id: b.pub_id,
        name: b.name,
        logoUrl: b.logoUrl ?? null,
        verified: !!b.verified,
      }
    : null;

const acceptedCountFor = async (listingId: Types.ObjectId) =>
  GiftedApplicationModel.countDocuments({ listingId, status: "accepted" });

const serializeListing = async (doc: ListingDoc, brand?: BrandLean | null) => {
  const acceptedCount = await acceptedCountFor(doc._id);
  return {
    id: doc.pub_id,
    brandId: brand?.pub_id,
    brand: toBrandSummary(brand),
    businessName: doc.businessName,
    title: doc.title,
    description: doc.description,
    category: doc.category,
    address: doc.address,
    city: doc.city,
    state: doc.state ?? "",
    country: doc.country,
    lat: doc.lat,
    lng: doc.lng,
    parkingInfo: doc.parkingInfo ?? "",
    keyFacts: doc.keyFacts ?? [],
    talkingPoints: doc.talkingPoints ?? [],
    availability: doc.availability ?? null,
    offerValueUSD: doc.offerValueUSD,
    acceptanceCap: doc.acceptanceCap,
    acceptedCount,
    slotsRemaining: Math.max(0, doc.acceptanceCap - acceptedCount),
    expiresAt: doc.expiresAt.toISOString(),
    reviewDueDays: doc.reviewDueDays,
    featured: !!doc.featured,
    featuredUntil: doc.featuredUntil?.toISOString() ?? null,
    verifiedOnly: !!doc.verifiedOnly,
    premiumTier: !!doc.premiumTier,
    criteria: doc.criteria ?? {},
    amountPaidUSD: doc.amountPaidUSD ?? 0,
    status: doc.status,
    views: doc.views ?? 0,
    imageUrl: doc.imageUrl ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
};

const creatorMeetsCriteria = (creator: CreatorLean, listing: ListingDoc): boolean => {
  const c = (listing.criteria ?? {}) as {
    minFollowersIG?: number;
    minFollowersTT?: number;
    minFollowersYT?: number;
    countries?: string[];
    states?: string[];
    cities?: string[];
    niches?: string[];
    verifiedOnly?: boolean;
    minEngagementPct?: number;
  };

  if (listing.verifiedOnly || c.verifiedOnly) {
    if (!creator.verified) return false;
  }

  const accounts = creator.accounts ?? [];
  const ig = accounts.find((a) => a.platform === "instagram")?.followers ?? 0;
  const tt = accounts.find((a) => a.platform === "tiktok")?.followers ?? 0;
  const yt = accounts.find((a) => a.platform === "youtube")?.followers ?? 0;

  if ((c.minFollowersIG ?? 0) > ig) return false;
  if ((c.minFollowersTT ?? 0) > tt) return false;
  if ((c.minFollowersYT ?? 0) > yt) return false;

  if (c.countries?.length) {
    const cc = (creator.country ?? "").toUpperCase();
    if (!c.countries.map((x) => x.toUpperCase()).includes(cc)) return false;
  }
  if (c.cities?.length) {
    const city = (creator.city ?? "").toLowerCase();
    if (!c.cities.some((x) => x.toLowerCase() === city)) return false;
  }
  if (c.niches?.length) {
    const tags = new Set([
      ...(creator.tags ?? []).map((t) => t.toLowerCase()),
      (creator.category ?? "").toLowerCase(),
    ]);
    if (!c.niches.some((n) => tags.has(n.toLowerCase()))) return false;
  }
  if (typeof c.minEngagementPct === "number" && (creator.engagement ?? 0) < c.minEngagementPct) {
    return false;
  }
  return true;
};

const refreshListingStatus = async (listing: ListingDoc) => {
  const now = new Date();
  if (listing.status === "closed") return listing;
  if (listing.expiresAt <= now && listing.status === "live") {
    await GiftedListingModel.updateOne({ _id: listing._id }, { $set: { status: "expired" } });
    return { ...listing, status: "expired" };
  }
  const accepted = await acceptedCountFor(listing._id);
  if (accepted >= listing.acceptanceCap && listing.status === "live") {
    await GiftedListingModel.updateOne({ _id: listing._id }, { $set: { status: "filled" } });
    return { ...listing, status: "filled" };
  }
  return listing;
};

giftedRouter.get(
  "/",
  requireAuth,
  validate({ query: browseQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof browseQuery>;
    const now = new Date();
    const filter: Record<string, unknown> = {
      status: "live",
      expiresAt: { $gt: now },
    };
    if (q.category) filter.category = q.category;
    if (q.city) filter.city = new RegExp(`^${q.city}$`, "i");
    if (q.country) filter.country = q.country.toUpperCase();
    if (q.featured === "true") filter.featured = true;
    if (q.q?.trim()) {
      const rx = new RegExp(q.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ title: rx }, { businessName: rx }, { description: rx }, { city: rx }];
    }

    // Browse is for discovery — brands should not see their own listings here (use /mine/listings).
    const ownBrand = await BrandModel.findOne({ userId: req.authUserId! }).select("_id").lean();
    if (ownBrand) {
      filter.brandId = { $ne: ownBrand._id };
    }

    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 24;
    const skip = (page - 1) * pageSize;

    const [rows, total] = await Promise.all([
      GiftedListingModel.find(filter).sort({ featured: -1, createdAt: -1 }).skip(skip).limit(pageSize).lean<ListingDoc[]>(),
      GiftedListingModel.countDocuments(filter),
    ]);

    const brandIds = [...new Set(rows.map((r) => String(r.brandId)))];
    const brands = await BrandModel.find({ _id: { $in: brandIds } }).lean<BrandLean[]>();
    const brandMap = new Map(brands.map((b) => [String(b._id), b]));

    const data = await Promise.all(
      rows.map((row) => serializeListing(row, brandMap.get(String(row.brandId)))),
    );

    res.json({ data, meta: buildPaginationMeta(page, pageSize, total) });
  }),
);

giftedRouter.post(
  "/fee-preview",
  requireAuth,
  requireRole("brand"),
  validate({ body: feePreviewBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof feePreviewBody>;
    const fee = computeGiftedListingFee(body);
    res.json({ data: fee });
  }),
);

giftedRouter.get(
  "/mine/listings",
  requireAuth,
  requireRole("brand"),
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean<BrandLean>();
    if (!brand) throw ApiError.notFound("Brand profile not found");

    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const [rows, total] = await Promise.all([
      GiftedListingModel.find({ brandId: brand._id }).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean<ListingDoc[]>(),
      GiftedListingModel.countDocuments({ brandId: brand._id }),
    ]);

    const data = await Promise.all(rows.map((row) => serializeListing(row, brand)));
    res.json({ data, meta: buildPaginationMeta(page, pageSize, total) });
  }),
);

giftedRouter.get(
  "/mine/applications",
  requireAuth,
  requireRole("creator"),
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean<CreatorLean>();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 20;
    const skip = (page - 1) * pageSize;

    const [apps, total] = await Promise.all([
      GiftedApplicationModel.find({ creatorId: creator._id, status: "accepted" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      GiftedApplicationModel.countDocuments({ creatorId: creator._id, status: "accepted" }),
    ]);

    const listingIds = apps.map((a) => a.listingId);
    const listings = await GiftedListingModel.find({ _id: { $in: listingIds } }).lean<ListingDoc[]>();
    const listingMap = new Map(listings.map((l) => [String(l._id), l]));
    const brandIds = [...new Set(listings.map((l) => String(l.brandId)))];
    const brands = await BrandModel.find({ _id: { $in: brandIds } }).lean<BrandLean[]>();
    const brandMap = new Map(brands.map((b) => [String(b._id), b]));

    const data = await Promise.all(
      apps.map(async (app) => {
        const listing = listingMap.get(String(app.listingId));
        if (!listing) return null;
        const brand = brandMap.get(String(listing.brandId));
        return {
          ...toApplicationPayload(app),
          listing: await serializeListing(listing, brand),
        };
      }),
    );

    res.json({
      data: data.filter(Boolean),
      meta: buildPaginationMeta(page, pageSize, total),
    });
  }),
);

giftedRouter.get(
  "/:id",
  requireAuth,
  validate({ params: listingIdParams }),
  asyncHandler(async (req, res) => {
    const row = await GiftedListingModel.findOne({ pub_id: req.params.id }).lean<ListingDoc>();
    if (!row) throw ApiError.notFound("Gifted listing not found");

    const refreshed = await refreshListingStatus(row);
    const brand = await BrandModel.findById(refreshed.brandId).lean<BrandLean>();
    await GiftedListingModel.updateOne({ _id: refreshed._id }, { $inc: { views: 1 } });
    res.json({ data: await serializeListing({ ...refreshed, views: refreshed.views + 1 }, brand) });
  }),
);

giftedRouter.post(
  "/",
  requireAuth,
  requireRole("brand"),
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean<BrandLean>();
    if (!brand) throw ApiError.notFound("Brand profile not found");

    const body = req.body as z.infer<typeof createBody>;
    const expiresInDays = body.expiresInDays ?? 30;
    const featured = !!body.featured;
    const acceptanceCap = body.acceptanceCap ?? 5;
    const fee = computeGiftedListingFee({
      featured,
      verifiedOnly: body.verifiedOnly,
      premiumTier: body.premiumTier,
      acceptanceCap,
    });

    const listingPubId = newId("gft");

    const doc = await GiftedListingModel.create({
      pub_id: listingPubId,
      brandId: brand._id,
      businessName: body.businessName.trim(),
      title: body.title.trim(),
      description: body.description.trim(),
      category: body.category,
      address: body.address.trim(),
      city: body.city.trim(),
      state: body.state?.trim() || undefined,
      country: body.country.trim().toUpperCase(),
      lat: body.lat,
      lng: body.lng,
      parkingInfo: body.parkingInfo?.trim(),
      keyFacts: body.keyFacts ?? [],
      talkingPoints: body.talkingPoints ?? [],
      availability: body.availability,
      offerValueUSD: body.offerValueUSD,
      acceptanceCap,
      expiresAt: new Date(Date.now() + expiresInDays * 86_400_000),
      reviewDueDays: body.reviewDueDays ?? 21,
      featured,
      featuredUntil: featured ? new Date(Date.now() + 7 * 86_400_000) : undefined,
      verifiedOnly: !!body.verifiedOnly,
      premiumTier: !!body.premiumTier,
      criteria: body.criteria ?? {},
      amountPaidUSD: fee.totalUSD,
      status: "live",
      views: 0,
      imageUrl: body.imageUrl,
    });

    try {
      await debitGiftedListingFee({
        brandUserId: brand.userId,
        listingPubId,
        amountUSD: fee.totalUSD,
        title: body.title.trim(),
      });
    } catch (err) {
      await GiftedListingModel.deleteOne({ _id: doc._id });
      throw err;
    }

    const row = doc.toObject() as ListingDoc;
    res.status(201).json({
      data: await serializeListing(row, brand),
      fee,
    });
  }),
);

giftedRouter.post(
  "/:id/claim",
  requireAuth,
  requireRole("creator"),
  validate({ params: listingIdParams, body: claimBody }),
  asyncHandler(async (req, res) => {
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean<CreatorLean>();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const listing = await GiftedListingModel.findOne({ pub_id: req.params.id }).lean<ListingDoc>();
    if (!listing) throw ApiError.notFound("Gifted listing not found");

    const refreshed = await refreshListingStatus(listing);
    if (refreshed.status !== "live" || refreshed.expiresAt <= new Date()) {
      throw ApiError.conflict("This gifted offer is no longer available");
    }

    if (!creatorMeetsCriteria(creator, refreshed)) {
      throw ApiError.forbidden("You do not meet the criteria for this offer");
    }

    const existing = await GiftedApplicationModel.findOne({
      listingId: refreshed._id,
      creatorId: creator._id,
      status: "accepted",
    }).lean();
    if (existing) {
      res.json({
        data: {
          ...toApplicationPayload(existing),
          alreadyClaimed: true,
        },
      });
      return;
    }

    const accepted = await acceptedCountFor(refreshed._id);
    if (accepted >= refreshed.acceptanceCap) {
      throw ApiError.conflict("All slots have been claimed");
    }

    const body = req.body as z.infer<typeof claimBody>;
    const checkInCode = generateGiftedCheckInCode();
    const app = await GiftedApplicationModel.create({
      pub_id: newId("gfa"),
      listingId: refreshed._id,
      creatorId: creator._id,
      status: "accepted",
      qrToken: checkInCode,
      scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : undefined,
    });

    const newAccepted = accepted + 1;
    if (newAccepted >= refreshed.acceptanceCap) {
      await GiftedListingModel.updateOne({ _id: refreshed._id }, { $set: { status: "filled" } });
    }

    res.status(201).json({
      data: {
        ...toApplicationPayload(app.toObject()),
        alreadyClaimed: false,
      },
    });
  }),
);

giftedRouter.post(
  "/scan",
  requireAuth,
  requireRole("brand"),
  validate({ body: scanBody }),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean<BrandLean>();
    if (!brand) throw ApiError.notFound("Brand profile not found");

    const body = req.body as z.infer<typeof scanBody>;
    const app = await resolveApplicationFromScanInput(body.qrToken);
    if (!app) throw ApiError.notFound("Invalid or expired QR code");

    const listing = await GiftedListingModel.findById(app.listingId).lean<ListingDoc>();
    if (!listing) throw ApiError.notFound("Listing not found");
    if (String(listing.brandId) !== String(brand._id)) {
      throw ApiError.forbidden("This QR belongs to another brand's listing");
    }

    if (app.scannedAt) {
      res.json({
        data: {
          ok: false,
          reason: "already-scanned",
          scannedAt: app.scannedAt.toISOString(),
          applicationId: app.pub_id,
        },
      });
      return;
    }

    const scannedAt = new Date();
    await GiftedApplicationModel.updateOne({ _id: app._id }, { $set: { scannedAt } });

    res.json({
      data: {
        ok: true,
        scannedAt: scannedAt.toISOString(),
        applicationId: app.pub_id,
        listing: await serializeListing(listing, brand),
      },
    });
  }),
);

giftedRouter.patch(
  "/:id",
  requireAuth,
  requireRole("brand"),
  validate({ params: listingIdParams, body: patchListingBody }),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean<BrandLean>();
    if (!brand) throw ApiError.notFound("Brand profile not found");

    const listing = await GiftedListingModel.findOne({ pub_id: req.params.id }).lean<ListingDoc>();
    if (!listing) throw ApiError.notFound("Gifted listing not found");
    if (String(listing.brandId) !== String(brand._id)) {
      throw ApiError.forbidden("Not your listing");
    }

    const body = req.body as z.infer<typeof patchListingBody>;
    const updates: Record<string, unknown> = {};

    if (body.action === "close") {
      updates.status = "closed";
    } else if (body.action === "extend") {
      const extra = body.extraDays ?? 30;
      updates.expiresAt = new Date(listing.expiresAt.getTime() + extra * 86_400_000);
      if (listing.status === "expired") updates.status = "live";
    } else if (body.action === "relist") {
      updates.status = "live";
      updates.expiresAt = new Date(Date.now() + (body.extraDays ?? 30) * 86_400_000);
      updates.views = 0;
    }

    await GiftedListingModel.updateOne({ _id: listing._id }, { $set: updates });
    const updated = await GiftedListingModel.findById(listing._id).lean<ListingDoc>();
    res.json({ data: await serializeListing(updated!, brand) });
  }),
);

giftedRouter.delete(
  "/applications/:id",
  requireAuth,
  requireRole("creator"),
  validate({ params: applicationIdParams }),
  asyncHandler(async (req, res) => {
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean<CreatorLean>();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const app = await GiftedApplicationModel.findOne({ pub_id: req.params.id, creatorId: creator._id });
    if (!app) throw ApiError.notFound("Application not found");

    app.status = "cancelled";
    await app.save();
    res.json({ data: { ok: true } });
  }),
);
