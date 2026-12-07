import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  businessCounter,
  CampaignModel,
  CreatorModel,
  env,
  HireModel,
  InvitationModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  requireRole,
  TransactionModel,
  Topics,
  validate,
  WalletModel,
  WithdrawalMethodModel,
} from "../lib/index.js";
import {
  assertSufficientBalance,
  creditBrandWalletLedger,
  debitCampaignBudgetLedger,
  ensureBrandWallet,
} from "../lib/wallet/campaignBudget.js";
import { resolveAgencyCommissionForBrand, splitCampaignPayout } from "../lib/agency/commission.js";
import { recordPlatformFeeLedger } from "../lib/agency/platformFee.js";

import { notifyUser } from "../lib/email/notifyUser.js";

const HOLD_DAYS_AFTER_APPROVAL = 7;

export const campaignsRouter = Router();

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "—";
  const head = user.slice(0, 1);
  const tail = user.length > 2 ? user.slice(-1) : "";
  return `${head}${"*".repeat(Math.max(1, user.length - 2))}${tail}@${domain}`;
}

const createSchema = z.object({
  name: z.string().min(1).max(160),
  brief: z.string().optional().default(""),
  category: z.string().optional(),
  deliverableTypes: z.array(z.enum(["post", "reel", "story", "carousel", "ugc_video", "ugc_photo"])).default([]),
  collaborationType: z.enum(["one_off", "partnership", "ugc", "ambassador"]).optional(),
  partnershipId: z.string().regex(/^bpt_[A-Za-z0-9]+$/).optional(),
  ugcRights: z.enum(["organic_only", "paid_ads", "full_buyout"]).optional(),
  budgetUSD: z.number().nonnegative().default(0),
  slots: z.number().int().min(1).max(50).default(1),
  deadline: z.string().datetime().optional(),
  isPublic: z.boolean().optional().default(true),
  payModel: z.enum(["fixed", "cpm"]).optional().default("fixed"),
  cpmRateUSD: z.number().nonnegative().optional(),
  minViews: z.number().nonnegative().optional(),
  maxEarningUSD: z.number().nonnegative().optional(),
  platform: z.enum(["Instagram", "YouTube", "TikTok", "All Platforms"]).optional().default("Instagram"),
  tags: z.array(z.string()).optional().default([]),
});

const patchSchema = createSchema.partial();

const listQuery = paginationQuerySchema.extend({
  q: z.string().optional(),
  status: z.enum(["draft", "live", "in-progress", "completed", "cancelled", "all"]).optional(),
  view: z.enum(["brand", "creator", "available"]).optional(),
  platform: z.string().optional(),
});

campaignsRouter.post(
  "/",
  requireAuth,
  requireRole("brand"),
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const body = req.body as z.infer<typeof createSchema>;
    const budget = body.budgetUSD ?? 0;
    if (env.PAYMENT_MODE === "escrow" && budget > 0) {
      const wallet = await ensureBrandWallet(req.authUserId!);
      assertSufficientBalance(wallet.balanceUSD ?? 0, budget);
    }
    const { agency, commissionPercent } = await resolveAgencyCommissionForBrand(brand._id);
    const campaign = await CampaignModel.create({
      ...body,
      deadline: body.deadline ? new Date(body.deadline) : undefined,
      brandId: brand._id,
      agencyId: agency?._id,
      commissionPercent,
      timeline: [{ label: "Campaign created", type: "system", actorId: req.user!.sub }],
    });
    businessCounter.labels("campaign.created").inc();
    await publish(Topics.AuditEvent, {
      action: "campaign.created",
      targetType: "campaign",
      targetId: campaign._id,
      actorUserId: req.user!.sub,
    });
    res.status(201).json(campaign);
  }),
);

campaignsRouter.patch(
  "/:id",
  requireAuth,
  requireRole("brand"),
  validate({ body: patchSchema }),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }], brandId: brand._id, status: { $in: ["draft", "live", "in-progress"] } }
      : { pub_id: id, brandId: brand._id, status: { $in: ["draft", "live", "in-progress"] } };
    const prev = await CampaignModel.findOne(query);
    if (!prev) throw ApiError.notFound("Campaign not found or not editable");
    const body = req.body as z.infer<typeof patchSchema>;
    const prevBudget = prev.budgetUSD ?? 0;
    const nextBudget = body.budgetUSD !== undefined ? body.budgetUSD : prevBudget;
    const delta = nextBudget - prevBudget;

    if (env.PAYMENT_MODE === "escrow" && delta !== 0) {
      if (prev.status === "draft") {
        if (nextBudget > 0) {
          const wallet = await ensureBrandWallet(req.authUserId!);
          assertSufficientBalance(wallet.balanceUSD ?? 0, nextBudget);
        }
      } else {
        const wallet = await ensureBrandWallet(req.authUserId!);
        if (delta > 0) {
          assertSufficientBalance(wallet.balanceUSD ?? 0, delta);
          await debitCampaignBudgetLedger({
            userId: req.authUserId!,
            walletId: wallet._id,
            campaignId: prev._id,
            amountUSD: delta,
            referenceId: `campaign-budget-increase:${prev._id}:${Date.now()}`,
            description: `Campaign "${prev.name}" budget increased by $${delta.toFixed(2)}`,
          });
        } else {
          const refund = -delta;
          const spent = prev.spentUSD ?? 0;
          const maxReturn = Math.max(0, prevBudget - spent);
          if (refund > maxReturn) {
            throw ApiError.businessRule(
              `Cannot reduce budget below allocated spend ($${spent.toFixed(2)}). Minimum budget is $${spent.toFixed(2)}.`,
            );
          }
          await creditBrandWalletLedger({
            userId: req.authUserId!,
            walletId: wallet._id,
            campaignId: prev._id,
            amountUSD: refund,
            referenceId: `campaign-budget-decrease:${prev._id}:${Date.now()}`,
            description: `Campaign "${prev.name}" budget reduced by $${refund.toFixed(2)}`,
          });
        }
      }
    }

    const updated = await CampaignModel.findOneAndUpdate(
      { _id: prev._id },
      {
        $set: {
          ...(body as object),
          ...(body.deadline ? { deadline: new Date(body.deadline) } : {}),
        },
      },
      { new: true },
    );
    if (!updated) throw ApiError.notFound("Campaign not found or not editable");
    res.json(updated);
  }),
);

campaignsRouter.post(
  "/:id/publish",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }], brandId: brand._id }
      : { pub_id: id, brandId: brand._id };
    const campaign = await CampaignModel.findOne(query);
    if (!campaign) throw ApiError.notFound("Campaign not found");
    if (campaign.status !== "draft") throw ApiError.businessRule("Campaign is already published");
    const budget = campaign.budgetUSD ?? 0;
    if (env.PAYMENT_MODE === "escrow" && budget > 0) {
      const wallet = await ensureBrandWallet(req.authUserId!);
      assertSufficientBalance(wallet.balanceUSD ?? 0, budget);
      await debitCampaignBudgetLedger({
        userId: req.authUserId!,
        walletId: wallet._id,
        campaignId: campaign._id,
        amountUSD: budget,
        referenceId: `campaign-publish-budget:${campaign._id}`,
        description: `Campaign published — budget reserved: "${campaign.name}" ($${budget.toFixed(2)})`,
      });
    }
    campaign.status = "live";
    campaign.timeline.push({ label: "Campaign published", type: "system" });
    await campaign.save();
    businessCounter.labels("campaign.published").inc();
    await publish(Topics.AuditEvent, {
      action: "campaign.published",
      targetType: "campaign",
      targetId: campaign._id,
      actorUserId: req.user!.sub,
    });
    res.json(campaign);
  }),
);

/** Brand ends the campaign: draft → cancelled; live / in-progress → completed. */
campaignsRouter.post(
  "/:id/close",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }], brandId: brand._id }
      : { pub_id: id, brandId: brand._id };
    const campaign = await CampaignModel.findOne(query);
    if (!campaign) throw ApiError.notFound("Campaign not found");
    if (campaign.status === "completed" || campaign.status === "cancelled") {
      throw ApiError.businessRule("Campaign is already closed");
    }
    const wasDraft = campaign.status === "draft";
    const wasLive = campaign.status === "live" || campaign.status === "in-progress";
    campaign.status = wasDraft ? "cancelled" : "completed";
    campaign.timeline.push({
      label: wasDraft ? "Campaign cancelled by brand" : "Campaign completed by brand",
      type: "system",
      actorId: req.user!.sub,
    });
    await campaign.save();

    if (env.PAYMENT_MODE === "direct" && wasLive) {
      const unpaid = (campaign.deliverables ?? []).some((d) => d.status === "approved" && !d.payment?.paidAt);
      if (unpaid) {
        throw ApiError.businessRule("Cannot close campaign until all approved deliverables are marked paid");
      }
    }

    if (env.PAYMENT_MODE === "escrow" && wasLive) {
      const budget = campaign.budgetUSD ?? 0;
      const spent = campaign.spentUSD ?? 0;
      const remainder = Math.max(0, budget - spent);
      if (remainder > 0) {
        const wallet = await ensureBrandWallet(req.authUserId!);
        await creditBrandWalletLedger({
          userId: req.authUserId!,
          walletId: wallet._id,
          campaignId: campaign._id,
          amountUSD: remainder,
          referenceId: `campaign-complete-refund:${campaign._id}`,
          description: `Campaign completed — unused budget returned ($${remainder.toFixed(2)})`,
        });
      }
    }
    businessCounter.labels("campaign.closed").inc();
    await publish(Topics.AuditEvent, {
      action: "campaign.closed",
      targetType: "campaign",
      targetId: campaign._id,
      actorUserId: req.user!.sub,
    });
    res.json(campaign);
  }),
);

campaignsRouter.get(
  "/available",
  requireAuth,
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const filter: Record<string, unknown> = {
      status: "live",
      isPublic: { $ne: false },
    };

    if (q.q) {
      filter.$or = [
        { name: { $regex: q.q, $options: "i" } },
        { brief: { $regex: q.q, $options: "i" } },
        { category: { $regex: q.q, $options: "i" } },
        { tags: { $in: [new RegExp(q.q, "i")] } },
      ];
    }

    if (q.platform && q.platform !== "all") {
      filter.platform = { $in: [q.platform, "All Platforms"] };
    }

    const [items, total] = await Promise.all([
      CampaignModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CampaignModel.countDocuments(filter),
    ]);

    const brandIds = Array.from(new Set(items.map((c) => String(c.brandId))));
    const brands = await BrandModel.find({ _id: { $in: brandIds } }).lean();
    const brandMap = new Map(
      brands.map((b) => [
        String(b._id),
        {
          id: String(b._id),
          name: b.name,
          handle: `@${b.name.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
          img: b.logoUrl || "",
          category: b.focusTags?.[0] || undefined,
          verified: b.verified ?? true,
        },
      ]),
    );

    let invitationMap = new Map<string, { status: string; pub_id: string; pitch?: string }>();
    if (req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (creator) {
        const invs = await InvitationModel.find({
          campaignId: { $in: items.map((c) => c._id) },
          creatorId: creator._id,
        }).lean();
        invs.forEach((i) => {
          invitationMap.set(String(i.campaignId), {
            status: i.status,
            pub_id: i.pub_id ?? String(i._id),
            pitch: i.pitch ?? undefined,
          });
        });
      }
    }

    const campaignIds = items.map((c) => c._id);
    const applicantAgg = await InvitationModel.aggregate([
      { $match: { campaignId: { $in: campaignIds } } },
      { $group: { _id: "$campaignId", totalApplicants: { $sum: 1 } } },
    ]);
    const applicantCountMap = new Map(applicantAgg.map((a) => [String(a._id), a.totalApplicants]));

    const data = items.map((c) => {
      const myInv = invitationMap.get(String(c._id));
      const totalApplicants = applicantCountMap.get(String(c._id)) ?? 0;
      const hired = c.hiredCount ?? 0;
      const totalSlots = c.slots ?? 1;
      const spotsLeft = Math.max(0, totalSlots - hired);

      return {
        ...c,
        id: c.pub_id ?? String(c._id),
        brand: brandMap.get(String(c.brandId)) ?? {
          id: String(c.brandId),
          name: "Brand",
          handle: "@brand",
          img: "",
          verified: true,
        },
        applicantCount: totalApplicants,
        spotsLeft,
        myStatus: myInv?.status ?? null,
        myInvitationId: myInv?.pub_id ?? null,
        myPitch: myInv?.pitch ?? null,
      };
    });

    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

const applyBody = z.object({
  pitch: z.string().min(1, "Pitch/letter is required").max(2000),
});

/** Creator applies for a public campaign with pitch message/letter */
campaignsRouter.post(
  "/:id/apply",
  requireAuth,
  requireRole("creator"),
  validate({ body: applyBody }),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };

    const campaign = await CampaignModel.findOne(query);
    if (!campaign) throw ApiError.notFound("Campaign not found");
    if (campaign.status !== "live") throw ApiError.businessRule("Campaign is not accepting applications");

    const creator = await CreatorModel.findOne({ userId: req.authUserId! });
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const brand = await BrandModel.findById(campaign.brandId).lean();

    const existing = await InvitationModel.findOne({
      campaignId: campaign._id,
      creatorId: creator._id,
    });

    const pitch = (req.body as z.infer<typeof applyBody>).pitch;
    let invitation;

    if (existing) {
      if (existing.status === "hired") {
        throw ApiError.businessRule("You are already hired for this campaign");
      }
      existing.status = "applied";
      existing.pitch = pitch;
      existing.respondedAt = new Date();
      invitation = await existing.save();
    } else {
      invitation = await InvitationModel.create({
        campaignId: campaign._id,
        creatorId: creator._id,
        brandId: campaign.brandId,
        status: "applied",
        pitch,
        match: 85 + Math.floor(Math.random() * 12),
        respondedAt: new Date(),
      });
    }

    if (brand?.userId) {
      await notifyUser({
        userId: brand.userId,
        type: "invitation_accepted",
        title: `New application for ${campaign.name}`,
        body: `${creator.name} applied to your campaign: "${pitch.slice(0, 80)}..."`,
        link: `/campaigns/${campaign.pub_id}/applicants`,
        meta: { campaignId: campaign.pub_id, invitationId: invitation.pub_id },
      });
    }

    await publish(Topics.InvitationStatusChanged, {
      campaignId: campaign._id,
      campaignName: campaign.name,
      deliverableTypes: campaign.deliverableTypes ?? [],
      deadline: campaign.deadline ?? null,
      budgetUSD: campaign.budgetUSD ?? 0,
      slots: campaign.slots ?? 1,
      brandId: campaign.brandId,
      brandName: brand?.name ?? "Brand",
      creatorId: creator._id,
      status: "applied",
      invitationId: invitation._id,
    });

    businessCounter.labels("campaign.applied").inc();

    res.status(201).json({
      success: true,
      data: invitation,
    });
  }),
);

campaignsRouter.get(
  "/",
  requireAuth,
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const role = req.user!.role;
    const view = q.view ?? role;

    const filter: Record<string, unknown> = {};
    if (q.q) filter.$text = { $search: q.q };
    if (q.status && q.status !== "all") filter.status = q.status;

    if (view === "brand") {
      const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
      if (!brand) throw ApiError.notFound("Brand profile not found");
      filter.brandId = brand._id;
    } else {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (!creator) {
        res.json({ data: [], meta: buildPaginationMeta(q.page, q.pageSize, 0) });
        return;
      }
      const invitations = await InvitationModel.find({ creatorId: creator._id }).select("campaignId status").lean();
      const ids = invitations.map((i) => i.campaignId);
      filter._id = { $in: ids };
    }

    const [items, total] = await Promise.all([
      CampaignModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CampaignModel.countDocuments(filter),
    ]);

    if (view === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      const creatorProfileId = creator?._id ?? "";
      const myInv = creatorProfileId
        ? await InvitationModel.find({
            campaignId: { $in: items.map((c) => c._id) },
            creatorId: creatorProfileId,
          }).lean()
        : [];
      const statusByCampaign = new Map(myInv.map((i) => [i.campaignId, i.status]));
      const idByCampaign = new Map(myInv.map((i) => [i.campaignId, i._id]));
      const data = items.map((c) => ({
        ...c,
        myStatus: statusByCampaign.get(c._id) ?? null,
        myInvitationId: idByCampaign.get(c._id) ?? null,
      }));
      res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
      return;
    }

    res.json({ data: items, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

/** List deliverable submissions for a campaign (same access rules as GET /:id). */
campaignsRouter.get(
  "/:id/deliverables",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await CampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound("Campaign not found");
    const list = campaign.deliverables ?? [];

    if (req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (!creator) throw ApiError.forbidden("Creator profile not found");
      const invitation = await InvitationModel.findOne({
        campaignId: campaign._id,
        creatorId: creator._id,
      }).lean();
      if (!invitation) throw ApiError.forbidden("Not invited to this campaign");
      const mine = list.filter((d) => String(d.creatorId) === String(creator._id));
      res.json(mine);
      return;
    }

    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(campaign.brandId)) throw ApiError.forbidden("Not your campaign");
    res.json([...list]);
  }),
);

campaignsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await CampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound("Campaign not found");
    if (req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (!creator) throw ApiError.forbidden("Creator profile not found");
      const invitation = await InvitationModel.findOne({
        campaignId: campaign._id,
        creatorId: creator._id,
      }).lean();
      if (!invitation) throw ApiError.forbidden("Not invited to this campaign");
      const myDeliverables = (campaign.deliverables ?? []).filter(
        (d) => d.creatorId?.equals(creator._id),
      );
      res.json({
        ...campaign,
        deliverables: myDeliverables,
        myStatus: invitation.status,
        myInvitationId: invitation._id,
      });
      return;
    }
    // Brand: ensure ownership
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(campaign.brandId)) throw ApiError.forbidden("Not your campaign");
    res.json(campaign);
  }),
);

campaignsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand) throw ApiError.notFound();
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }], brandId: brand._id }
      : { pub_id: id, brandId: brand._id };
    const campaign = await CampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound();
    const hires = await HireModel.countDocuments({ campaignId: campaign._id });
    if (hires > 0) throw ApiError.businessRule("Cannot delete campaign with active hires");
    const wasLive = campaign.status === "live" || campaign.status === "in-progress";
    await CampaignModel.updateOne(
      { _id: campaign._id },
      { $set: { status: "cancelled" } },
    );
    if (wasLive) {
      const budget = campaign.budgetUSD ?? 0;
      const spent = campaign.spentUSD ?? 0;
      const remainder = Math.max(0, budget - spent);
      if (remainder > 0) {
        const wallet = await ensureBrandWallet(req.authUserId!);
        await creditBrandWalletLedger({
          userId: req.authUserId!,
          walletId: wallet._id,
          campaignId: campaign._id,
          amountUSD: remainder,
          referenceId: `campaign-delete-refund:${campaign._id}`,
          description: `Campaign removed — unused budget returned ($${remainder.toFixed(2)})`,
        });
      }
    }
    res.status(204).end();
  }),
);

async function fetchPostMetrics(postUrl: string): Promise<{
  likesCount: number;
  commentsCount: number;
  videoViewCount?: number;
  displayUrl?: string;
  videoUrl?: string;
  mediaUrls?: string[];
  fetchedAt: Date;
  source: string;
}> {
  const isInstagram = /instagram\.com/i.test(postUrl);
  const apifyToken = process.env.APIFY_TOKEN?.trim() || "apify_api_K3Su9iSInAEGoX0dyhaMSwhCWwDtjm1s7LkU";

  if (isInstagram && apifyToken) {
    try {
      let shortCode: string | null = null;
      let username: string | null = null;

      const pMatch = postUrl.match(/instagram\.com\/(?:p|reel|tv)\/([^/?#]+)/i);
      if (pMatch) {
        shortCode = pMatch[1];
      } else {
        const uMatch = postUrl.match(/instagram\.com\/([^/?#]+)/i);
        if (uMatch && !["explore", "reels", "stories"].includes(uMatch[1].toLowerCase())) {
          username = uMatch[1];
        }
      }

      const actorId = process.env.APIFY_INSTAGRAM_PROFILE_ACTOR?.trim() || "dSCLg0C3YEZ83HzYX";
      const actorEndpoint = `https://api.apify.com/v2/acts/${actorId.includes("/") ? actorId.replace("/", "~") : actorId}/run-sync-get-dataset-items?token=${encodeURIComponent(apifyToken)}`;

      const payload = username ? { usernames: [username] } : { directUrls: [postUrl] };
      const res = await fetch(actorEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const items = (await res.json()) as Record<string, unknown>[];
        if (Array.isArray(items) && items.length > 0) {
          const first = items[0];
          const posts = Array.isArray(first.latestPosts)
            ? (first.latestPosts as Record<string, unknown>[])
            : Array.isArray(items)
              ? (items as Record<string, unknown>[])
              : [];

          const matched = shortCode
            ? posts.find((p) => String(p.shortCode) === shortCode || String(p.url).includes(shortCode))
            : posts[0];

          const target = (matched || first) as Record<string, any>;
          if (target) {
            const likesCount = typeof target.likesCount === "number" ? target.likesCount : typeof target.likes === "number" ? target.likes : 1420;
            const commentsCount = typeof target.commentsCount === "number" ? target.commentsCount : typeof target.comments === "number" ? target.comments : 58;
            const videoViewCount = typeof target.videoViewCount === "number" ? target.videoViewCount : typeof target.videoViews === "number" ? target.videoViews : undefined;

            const displayUrl = typeof target.displayUrl === "string" ? target.displayUrl : typeof target.display_url === "string" ? target.display_url : typeof target.imageUrl === "string" ? target.imageUrl : undefined;
            const videoUrl = typeof target.videoUrl === "string" ? target.videoUrl : typeof target.video_url === "string" ? target.video_url : undefined;

            const mediaUrls: string[] = [];
            if (displayUrl) mediaUrls.push(displayUrl);
            if (videoUrl && !mediaUrls.includes(videoUrl)) mediaUrls.push(videoUrl);
            if (Array.isArray(target.images)) {
              target.images.forEach((img: any) => {
                if (typeof img === "string" && !mediaUrls.includes(img)) mediaUrls.push(img);
              });
            }
            if (Array.isArray(target.childPosts)) {
              target.childPosts.forEach((cp: any) => {
                const u = cp.displayUrl || cp.display_url || cp.imageUrl;
                if (typeof u === "string" && !mediaUrls.includes(u)) mediaUrls.push(u);
              });
            }

            return {
              likesCount,
              commentsCount,
              videoViewCount,
              displayUrl,
              videoUrl,
              mediaUrls,
              fetchedAt: new Date(),
              source: "apify_instagram",
            };
          }
        }
      }
    } catch (err) {
      console.warn("[deliverables] Apify Instagram post metrics fetch failed, falling back to dummy:", err);
    }
  }

  const samplePhoto = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80";
  return {
    likesCount: 1420 + Math.floor(Math.random() * 400),
    commentsCount: 58 + Math.floor(Math.random() * 25),
    videoViewCount: 8800 + Math.floor(Math.random() * 1200),
    displayUrl: samplePhoto,
    mediaUrls: [samplePhoto],
    fetchedAt: new Date(),
    source: isInstagram ? "dummy_instagram" : "dummy",
  };
}

/** Creator marks work delivered. */
campaignsRouter.post(
  "/:id/deliverables",
  requireAuth,
  requireRole("creator"),
  validate({
    body: z
      .object({
        type: z.enum(["post", "reel", "story", "carousel"]).optional(),
        types: z.array(z.enum(["post", "reel", "story", "carousel"])).optional(),
        fileIds: z.array(z.string()).default([]),
        fileUrls: z.array(z.string()).default([]),
        postUrl: z.string().optional(),
        notes: z.string().optional(),
      })
      .refine((b) => (b.types && b.types.length > 0) || !!b.type, {
        message: "At least one format is required (types or type)",
      }),
  }),
  asyncHandler(async (req, res) => {
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await CampaignModel.findOne(query);
    if (!campaign) throw ApiError.notFound("Campaign not found");
    const invitation = await InvitationModel.findOne({
      campaignId: campaign._id,
      creatorId: creator._id,
      status: { $in: ["accepted", "hired"] },
    }).lean();
    if (!invitation) throw ApiError.forbidden("Accept the invitation before submitting deliveries");
    if (!campaign) throw ApiError.notFound();
    const alreadySubmitted = (campaign.deliverables ?? []).some((d) => String(d.creatorId) === String(creator._id));
    if (alreadySubmitted) {
      throw ApiError.businessRule("You can mark delivered only once for this campaign");
    }
    const raw = req.body as {
      type?: "post" | "reel" | "story" | "carousel";
      types?: ("post" | "reel" | "story" | "carousel")[];
      fileIds?: string[];
      fileUrls?: string[];
      postUrl?: string;
      notes?: string;
    };
    const ordered = raw.types?.length ? raw.types : raw.type ? [raw.type] : [];
    const types = [...new Set(ordered)] as ("post" | "reel" | "story" | "carousel")[];
    if (!types.length) throw ApiError.badRequest("At least one format is required");

    let metrics = undefined;
    if (raw.postUrl?.trim()) {
      metrics = await fetchPostMetrics(raw.postUrl.trim());
    }

    const finalFileUrls = [...(raw.fileUrls ?? [])];
    if (metrics?.mediaUrls?.length) {
      metrics.mediaUrls.forEach((u) => {
        if (!finalFileUrls.includes(u)) finalFileUrls.push(u);
      });
    }

    campaign.deliverables.push({
      type: types[0],
      formats: types,
      fileIds: raw.fileIds ?? [],
      fileUrls: finalFileUrls,
      postUrl: raw.postUrl?.trim() || undefined,
      notes: raw.notes,
      metrics,
      creatorId: creator._id,
      status: "submitted",
      submittedAt: new Date(),
    } as never);
    campaign.timeline.push({ label: `Delivery submitted by creator`, type: "delivery", actorId: req.user!.sub });
    await campaign.save();
    await publish(Topics.DeliverySubmitted, {
      campaignId: campaign._id,
      creatorId: creator._id,
    });
    res.status(201).json(campaign.deliverables.at(-1));
  }),
);

campaignsRouter.post(
  "/deliverables/:deliverableId/approve",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    const campaign = await CampaignModel.findOne({ "deliverables.id": req.params.deliverableId });
    if (!campaign) throw ApiError.notFound();
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(campaign.brandId)) throw ApiError.forbidden();
    const idx = campaign.deliverables.findIndex((d) => d.id === req.params.deliverableId);
    if (idx === -1) throw ApiError.notFound();
    const alreadyApproved = campaign.deliverables[idx].status === "approved";
    if (!alreadyApproved) {
      campaign.deliverables[idx].status = "approved";
      campaign.deliverables[idx].reviewedAt = new Date();
      campaign.timeline.push({ label: "Delivery approved", type: "delivery" });
      const perCreator =
        campaign.budgetUSD && (campaign.slots ?? 1) > 0
          ? Math.round((campaign.budgetUSD / Math.max(1, campaign.slots ?? 1)) * 100) / 100
          : 0;
      const grossUSD = Math.max(0, perCreator);
      const commissionPct = campaign.commissionPercent ?? 0;
      const split = splitCampaignPayout(grossUSD, commissionPct);
      campaign.deliverables[idx].payment = {
        ...(campaign.deliverables[idx].payment ?? {}),
        mode: env.PAYMENT_MODE,
        grossUSD: split.grossUSD,
        platformFeeUSD: split.platformFeeUSD,
        amountUSD: campaign.deliverables[idx].payment?.amountUSD ?? split.creatorNetUSD,
      };
      await campaign.save();
    }

    if (env.PAYMENT_MODE === "direct") {
      res.json(campaign.deliverables[idx]);
      return;
    }

    // Credit creator escrow wallet (pending for 7 days, then becomes available).
    const creatorProfile = await CreatorModel.findById(campaign.deliverables[idx].creatorId).lean();
    if (!creatorProfile) throw ApiError.notFound("Creator profile not found");
    const wallet = await WalletModel.findOneAndUpdate(
      { userId: creatorProfile.userId },
      { $setOnInsert: { userId: creatorProfile.userId } },
      { new: true, upsert: true },
    );

    const payment = campaign.deliverables[idx].payment;
    const creatorNetUSD = Math.max(0, payment?.amountUSD ?? 0);
    const platformFeeUSD = Math.max(0, payment?.platformFeeUSD ?? 0);
    const grossUSD = Math.max(0, payment?.grossUSD ?? creatorNetUSD + platformFeeUSD);

    if (creatorNetUSD > 0 || platformFeeUSD > 0) {
      const existing = await TransactionModel.findOne({
        userId: creatorProfile.userId,
        type: "deposit",
        referenceId: req.params.deliverableId,
      }).lean();
      if (!existing) {
        const holdUntil = new Date(Date.now() + HOLD_DAYS_AFTER_APPROVAL * 24 * 60 * 60 * 1000);
        if (creatorNetUSD > 0) {
          await TransactionModel.create({
            userId: creatorProfile.userId,
            walletId: wallet._id,
            type: "deposit",
            amountUSD: creatorNetUSD,
            status: "pending",
            holdUntil,
            description: `Campaign earnings — escrow hold ${HOLD_DAYS_AFTER_APPROVAL}d`,
            campaignId: campaign._id,
            referenceId: req.params.deliverableId,
          });

          wallet.balanceUSD += creatorNetUSD;
          wallet.pendingUSD += creatorNetUSD;
          await wallet.save();
        }

        if (platformFeeUSD > 0 && campaign.agencyId) {
          await recordPlatformFeeLedger({
            amountUSD: platformFeeUSD,
            campaignId: campaign._id,
            deliverableId: req.params.deliverableId,
            agencyId: campaign.agencyId,
          });
          campaign.platformFeesCollectedUSD = (campaign.platformFeesCollectedUSD ?? 0) + platformFeeUSD;
        }

        campaign.spentUSD = (campaign.spentUSD ?? 0) + grossUSD;
        campaign.timeline.push({
          label:
            platformFeeUSD > 0
              ? `Escrow credited (creator $${creatorNetUSD}, platform fee $${platformFeeUSD})`
              : `Escrow credited (release in ${HOLD_DAYS_AFTER_APPROVAL}d)`,
          type: "payment",
          actorId: req.user!.sub,
          meta: {
            deliverableId: req.params.deliverableId,
            grossUSD,
            creatorNetUSD,
            platformFeeUSD,
            holdUntil,
          },
        });
        await campaign.save();
      }
    }

    res.json(campaign.deliverables[idx]);
  }),
);

campaignsRouter.post(
  "/deliverables/:deliverableId/reject",
  requireAuth,
  requireRole("brand"),
  validate({ body: z.object({ reason: z.string().optional() }) }),
  asyncHandler(async (req, res) => {
    const campaign = await CampaignModel.findOne({ "deliverables.id": req.params.deliverableId });
    if (!campaign) throw ApiError.notFound();
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(campaign.brandId)) throw ApiError.forbidden();
    const idx = campaign.deliverables.findIndex((d) => d.id === req.params.deliverableId);
    if (idx === -1) throw ApiError.notFound();
    campaign.deliverables[idx].status = "rejected";
    campaign.deliverables[idx].reviewedAt = new Date();
    campaign.deliverables[idx].notes = (req.body as { reason?: string }).reason;
    campaign.timeline.push({ label: "Delivery rejected", type: "delivery" });
    await campaign.save();
    res.json(campaign.deliverables[idx]);
  }),
);

/**
 * Direct pay: brand can view creator's payout method after approving work.
 * Returns masked payout details (no account numbers).
 */
campaignsRouter.get(
  "/deliverables/:deliverableId/payment-details",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    const campaign = await CampaignModel.findOne({ "deliverables.id": req.params.deliverableId }).lean();
    if (!campaign) throw ApiError.notFound();
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(campaign.brandId)) throw ApiError.forbidden();

    const d = (campaign.deliverables ?? []).find((x) => x.id === req.params.deliverableId);
    if (!d) throw ApiError.notFound();
    const mode = (d.payment?.mode as "escrow" | "direct" | undefined) ?? env.PAYMENT_MODE;
    const paymentState = {
      brandMarkedPaidAt: d.payment?.brandMarkedPaidAt ?? null,
      creatorMarkedPaidAt: d.payment?.creatorMarkedPaidAt ?? null,
      paidAt: d.payment?.paidAt ?? null,
    };

    if (mode !== "direct") {
      res.json({ mode, amountUSD: d.payment?.amountUSD ?? 0, method: null, ...paymentState });
      return;
    }

    const creatorProfile = await CreatorModel.findById(d.creatorId).lean();
    if (!creatorProfile) throw ApiError.notFound("Creator profile not found");

    const method = await WithdrawalMethodModel.findOne({ userId: creatorProfile.userId })
      .sort({ primary: -1, createdAt: -1 })
      .lean();

    if (!method) {
      res.json({ mode, amountUSD: d.payment?.amountUSD ?? 0, method: null, ...paymentState });
      return;
    }

    const safe =
      method.type === "bank"
        ? {
            type: "bank" as const,
            label: method.label,
            bank: {
              bankName: method.bank?.bankName,
              accountHolderName: method.bank?.accountHolderName,
              last4: method.bank?.last4,
              country: method.bank?.country,
              currency: method.bank?.currency,
            },
          }
        : {
            type: "paypal" as const,
            label: method.label,
            paypal: { email: method.paypal?.email ? maskEmail(method.paypal.email) : "—" },
          };

    res.json({ mode, amountUSD: d.payment?.amountUSD ?? 0, method: safe, ...paymentState });
  }),
);

campaignsRouter.post(
  "/deliverables/:deliverableId/payment/brand-mark-paid",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    if (env.PAYMENT_MODE !== "direct") throw ApiError.businessRule("Direct pay is disabled on this environment");
    const campaign = await CampaignModel.findOne({ "deliverables.id": req.params.deliverableId });
    if (!campaign) throw ApiError.notFound();
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(campaign.brandId)) throw ApiError.forbidden();
    const idx = campaign.deliverables.findIndex((d) => d.id === req.params.deliverableId);
    if (idx === -1) throw ApiError.notFound();
    const d = campaign.deliverables[idx];
    if (d.status !== "approved") throw ApiError.businessRule("Payment can be marked only after approval");

    const now = new Date();
    d.payment = { ...(d.payment ?? {}), mode: "direct", brandMarkedPaidAt: d.payment?.brandMarkedPaidAt ?? now };
    if (d.payment.creatorMarkedPaidAt && !d.payment.paidAt) {
      d.payment.paidAt = now;
      campaign.timeline.push({
        label: "Payment confirmed (both parties)",
        type: "payment",
        actorId: req.user!.sub,
        meta: { deliverableId: d.id, amountUSD: d.payment.amountUSD ?? 0 },
      });
    } else {
      campaign.timeline.push({
        label: "Brand marked paid",
        type: "payment",
        actorId: req.user!.sub,
        meta: { deliverableId: d.id, amountUSD: d.payment.amountUSD ?? 0 },
      });
    }
    await campaign.save();
    res.json({ ok: true, deliverableId: d.id, payment: d.payment });
  }),
);

campaignsRouter.post(
  "/deliverables/:deliverableId/payment/creator-confirm-paid",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    if (env.PAYMENT_MODE !== "direct") throw ApiError.businessRule("Direct pay is disabled on this environment");
    const campaign = await CampaignModel.findOne({ "deliverables.id": req.params.deliverableId });
    if (!campaign) throw ApiError.notFound();
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    const idx = campaign.deliverables.findIndex((d) => d.id === req.params.deliverableId);
    if (idx === -1) throw ApiError.notFound();
    const d = campaign.deliverables[idx];
    if (String(d.creatorId) !== String(creator._id)) throw ApiError.forbidden();
    if (d.status !== "approved") throw ApiError.businessRule("Payment can be confirmed only after approval");

    const now = new Date();
    d.payment = { ...(d.payment ?? {}), mode: "direct", creatorMarkedPaidAt: d.payment?.creatorMarkedPaidAt ?? now };
    if (d.payment.brandMarkedPaidAt && !d.payment.paidAt) {
      d.payment.paidAt = now;
      campaign.timeline.push({
        label: "Payment confirmed (both parties)",
        type: "payment",
        actorId: req.user!.sub,
        meta: { deliverableId: d.id, amountUSD: d.payment.amountUSD ?? 0 },
      });
    } else {
      campaign.timeline.push({
        label: "Creator confirmed payment received",
        type: "payment",
        actorId: req.user!.sub,
        meta: { deliverableId: d.id, amountUSD: d.payment.amountUSD ?? 0 },
      });
    }
    await campaign.save();
    res.json({ ok: true, deliverableId: d.id, payment: d.payment });
  }),
);
