import { customAlphabet } from "nanoid";
import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  AffiliateAttributionModel,
  AffiliateLinkModel,
  BrandModel,
  BrandPartnershipModel,
  buildPaginationMeta,
  CampaignModel,
  CreatorModel,
  paginationQuerySchema,
  requireAuth,
  requireRole,
  validate,
} from "../lib/index.js";
import { resolveAffiliateParties, settleAffiliateCommission } from "../lib/wallet/affiliatePayout.js";

export const affiliateRouter = Router();

const codeAlphabet = customAlphabet("23456789abcdefghijkmnpqrstuvwxyz", 10);

const linkIdParams = z.object({
  id: z.string().regex(/^afl_[A-Za-z0-9]+$/).max(64),
});

const createLinkBody = z.object({
  creatorId: z.string().regex(/^cre_[A-Za-z0-9]+$/),
  campaignId: z.string().regex(/^cmp_[A-Za-z0-9]+$/).optional(),
  partnershipId: z.string().regex(/^bpt_[A-Za-z0-9]+$/).optional(),
  landingPath: z.string().max(500).default("/"),
  commissionCents: z.number().int().min(0).default(0),
});

const conversionBody = z.object({
  amountCents: z.number().int().min(0).optional(),
  meta: z.record(z.unknown()).optional(),
});

affiliateRouter.post(
  "/links",
  requireAuth,
  requireRole("brand"),
  validate({ body: createLinkBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createLinkBody>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const creator = await CreatorModel.findById(body.creatorId).lean();
    if (!creator) throw ApiError.notFound("Creator not found");

    if (body.partnershipId) {
      const p = await BrandPartnershipModel.exists({
        _id: body.partnershipId,
        brandId: brand._id,
        creatorId: body.creatorId,
        status: "active",
      });
      if (!p) throw ApiError.businessRule("Active partnership required");
    }
    if (body.campaignId) {
      const c = await CampaignModel.exists({ _id: body.campaignId, brandId: brand._id });
      if (!c) throw ApiError.notFound("Campaign not found");
    }

    let code = codeAlphabet();
    for (let i = 0; i < 8; i++) {
      if (!(await AffiliateLinkModel.exists({ code }))) break;
      code = codeAlphabet();
    }

    const doc = await AffiliateLinkModel.create({
      brandId: brand._id,
      creatorId: body.creatorId,
      campaignId: body.campaignId,
      partnershipId: body.partnershipId,
      code,
      landingPath: body.landingPath,
      commissionCents: body.commissionCents,
    });
    res.status(201).json(doc);
  }),
);

affiliateRouter.get(
  "/links",
  requireAuth,
  requireRole("brand"),
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const filter = { brandId: brand._id, active: true };
    const [data, total] = await Promise.all([
      AffiliateLinkModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      AffiliateLinkModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

affiliateRouter.get(
  "/links/:id",
  requireAuth,
  requireRole("brand"),
  validate({ params: linkIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof linkIdParams>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const link = await AffiliateLinkModel.findOne({ _id: id, brandId: brand._id }).lean();
    if (!link) throw ApiError.notFound("Link not found");
    const recent = await AffiliateAttributionModel.find({ linkId: id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ link, recentAttributions: recent });
  }),
);

affiliateRouter.post(
  "/track/:code",
  validate({ params: z.object({ code: z.string().min(4).max(32) }) }),
  asyncHandler(async (req, res) => {
    const { code } = req.params;
    const link = await AffiliateLinkModel.findOne({ code, active: true });
    if (!link) throw ApiError.notFound("Invalid affiliate code");
    await AffiliateLinkModel.updateOne({ _id: link._id }, { $inc: { clickCount: 1 } });
    await AffiliateAttributionModel.create({ linkId: link._id, eventType: "click" });
    res.json({ ok: true, landingPath: link.landingPath, linkId: link._id });
  }),
);

affiliateRouter.post(
  "/links/:id/conversions",
  requireAuth,
  requireRole("brand"),
  validate({ params: linkIdParams, body: conversionBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof linkIdParams>;
    const body = req.body as z.infer<typeof conversionBody>;
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const link = await AffiliateLinkModel.findOne({ _id: id, brandId: brand._id, active: true });
    if (!link) throw ApiError.notFound("Link not found");

    const commissionCents = body.amountCents ?? link.commissionCents;
    const { brand: brandDoc, creator } = await resolveAffiliateParties(link.brandId, link.creatorId);

    if (commissionCents > 0) {
      await settleAffiliateCommission({
        brandUserId: brandDoc.userId,
        creatorUserId: creator.userId,
        linkId: link._id,
        commissionCents,
      });
    }

    await AffiliateLinkModel.updateOne(
      { _id: link._id },
      { $inc: { conversionCount: 1, totalCommissionCents: commissionCents } },
    );
    const attribution = await AffiliateAttributionModel.create({
      linkId: link._id,
      eventType: "conversion",
      amountCents: commissionCents,
      meta: body.meta,
    });
    res.status(201).json(attribution);
  }),
);
