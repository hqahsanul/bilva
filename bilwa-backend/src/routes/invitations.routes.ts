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
  HireModel,
  InvitationModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  requireRole,
  Topics,
  validate,
} from "../lib/index.js";
import { serializeMediaValue } from "../lib/storage/mediaKey.js";
import { notifyUser } from "../lib/email/notifyUser.js";

export const invitationsRouter = Router();

// Note: invitation list/send live under /campaigns/:id/invitations conceptually,
// but for simplicity and to match the API doc, we expose direct invitation actions
// here and provide a campaign-scoped sub-mount in routes/index.

const inviteBody = z.object({ creatorIds: z.array(z.string()).min(1).max(50) });

const sendCampaignInvites = asyncHandler(async (req, res) => {
  const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
  if (!brand) throw ApiError.notFound("Brand profile not found");
  const campaign = await CampaignModel.findOne({ pub_id: req.params.id, brandId: brand._id });
  if (!campaign) throw ApiError.notFound("Campaign not found");
  if (!["live", "in-progress"].includes(campaign.status)) {
    throw ApiError.businessRule("Campaign must be live before inviting creators");
  }

  const existing = await InvitationModel.find({
    campaignId: campaign._id,
    status: { $in: ["invited", "accepted", "hired"] },
  })
    .select("creatorId")
    .lean();
  const occupied = existing.length;
  const slotsRemaining = Math.max(0, campaign.slots - occupied);
  const taken = new Set(existing.map((e) => String(e.creatorId)));
  const pubIds = (req.body as z.infer<typeof inviteBody>).creatorIds;
  const creators = await CreatorModel.find({ pub_id: { $in: pubIds } }).lean();
  const toInvite = creators.filter((c) => !taken.has(String(c._id)));
  if (toInvite.length === 0) throw ApiError.businessRule("All selected creators are already on this campaign");
  if (toInvite.length > slotsRemaining) {
    throw ApiError.businessRule(`Only ${slotsRemaining} slots remaining`, { slotsRemaining });
  }

  const docs = toInvite.map((c) => ({
    campaignId: campaign._id,
    creatorId: c._id,
    brandId: brand._id,
    status: "invited" as const,
    match: 80 + Math.floor(Math.random() * 18),
  }));
  const created = await InvitationModel.insertMany(docs);

  await Promise.all(
    created.map((inv) => {
      const userId = creators.find((c) => c._id.equals(inv.creatorId))?.userId;
      if (!userId) return Promise.resolve();
      return notifyUser({
        userId,
        type: "invitation_received",
        title: `Invitation to ${campaign.name}`,
        body: `${brand.name} invited you to a campaign.`,
        link: `/campaigns/${campaign.pub_id}`,
        meta: { campaignId: campaign.pub_id, invitationId: inv.pub_id },
      });
    }),
  );

  // Tell chat-service to ensure a campaign thread exists for each invited creator.
  await Promise.all(
    created.map((inv) =>
      publish(Topics.InvitationStatusChanged, {
        campaignId: campaign._id,
        campaignName: campaign.name,
        deliverableTypes: campaign.deliverableTypes ?? [],
        deadline: campaign.deadline ?? null,
        budgetUSD: campaign.budgetUSD ?? 0,
        slots: campaign.slots ?? 1,
        brandId: brand._id,
        brandName: brand.name,
        creatorId: inv.creatorId,
        status: "invited",
        invitationId: inv._id,
      }),
    ),
  );

  businessCounter.labels("invitation.sent").inc(created.length);

  res.status(201).json({
    data: created,
    slotsRemaining: slotsRemaining - created.length,
  });
});

const listCampaignInvites = asyncHandler(async (req, res) => {
  const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
  if (!brand) throw ApiError.notFound();
  const campaign = await CampaignModel.findOne({ pub_id: req.params.id, brandId: brand._id }).lean();
  if (!campaign) throw ApiError.notFound();

  const q = req.query as unknown as { page: number; pageSize: number; status: string; q?: string };
  const filter: Record<string, unknown> = { campaignId: campaign._id };
  if (q.status && q.status !== "all") filter.status = q.status;

  const [invitations, total] = await Promise.all([
    InvitationModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((q.page - 1) * q.pageSize)
      .limit(q.pageSize)
      .lean(),
    InvitationModel.countDocuments(filter),
  ]);
  const creatorIds = invitations.map((i) => i.creatorId);
  const creators = await CreatorModel.find({ _id: { $in: creatorIds } }).lean();
  const map = new Map(creators.map((c) => [String(c._id), c]));
  const data = invitations
    .map((inv) => {
      const c = map.get(String(inv.creatorId));
      if (!c) return null;
      if (q.q) {
        const haystack = `${c.name} ${c.handle} ${c.city ?? ""}`.toLowerCase();
        if (!haystack.includes(q.q.toLowerCase())) return null;
      }
      return {
        ...inv,
        id: inv.pub_id ?? String(inv._id),
        creator: {
          id: String(c._id),
          name: c.name,
          handle: c.handle,
          img: serializeMediaValue(c.img) ?? c.img ?? "",
          city: c.city,
          country: c.country,
          rating: c.rating,
          followers: c.followers,
          engagement: c.engagement,
          rateUSD: c.rateUSD,
        },
      };
    })
    .filter(Boolean);

  const summary = await InvitationModel.aggregate<{ _id: string; n: number }>([
    { $match: { campaignId: campaign._id } },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]);
  const counts: Record<string, number> = { invited: 0, applied: 0, accepted: 0, hired: 0, declined: 0 };
  summary.forEach((s) => (counts[s._id] = s.n));
  const slotsRemaining = Math.max(0, campaign.slots - (campaign.hiredCount ?? counts.hired ?? 0));

  res.json({
    data,
    meta: buildPaginationMeta(q.page, q.pageSize, total),
    summary: { ...counts, slots: campaign.slots, slotsRemaining },
  });
});

// Canonical: /campaigns/:id/invitations
invitationsRouter.post(
  "/:id/invitations",
  requireAuth,
  requireRole("brand"),
  validate({ body: inviteBody }),
  sendCampaignInvites,
);

invitationsRouter.get(
  "/:id/invitations",
  requireAuth,
  requireRole("brand"),
  validate({
    query: paginationQuerySchema.extend({
      status: z.enum(["invited", "applied", "accepted", "hired", "declined", "all"]).default("all"),
      q: z.string().optional(),
    }),
  }),
  listCampaignInvites,
);

// Back-compat: /invitations/campaigns/:id
invitationsRouter.post(
  "/campaigns/:id",
  requireAuth,
  requireRole("brand"),
  validate({ body: inviteBody }),
  sendCampaignInvites,
);

invitationsRouter.get(
  "/campaigns/:id",
  requireAuth,
  requireRole("brand"),
  validate({
    query: paginationQuerySchema.extend({
      status: z.enum(["invited", "applied", "accepted", "hired", "declined", "all"]).default("all"),
      q: z.string().optional(),
    }),
  }),
  listCampaignInvites,
);

invitationsRouter.post(
  "/:id/accept",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const inv = /^[a-f0-9]{24}$/i.test(id)
      ? await InvitationModel.findOne({ $or: [{ pub_id: id }, { _id: id }] })
      : await InvitationModel.findOne({ pub_id: id });
    if (!inv) throw ApiError.notFound();
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    if (!creator || String(inv.creatorId) !== String(creator._id)) throw ApiError.forbidden();
    if (inv.status !== "invited") throw ApiError.businessRule(`Cannot accept from ${inv.status}`);
    inv.status = "accepted";
    inv.respondedAt = new Date();
    await inv.save();
    businessCounter.labels("invitation.accepted").inc();
    const brandDoc = await BrandModel.findById(inv.brandId).lean();
    const campaignDoc = await CampaignModel.findById(inv.campaignId).select("pub_id").lean();
    if (brandDoc?.userId) {
      await notifyUser({
        userId: brandDoc.userId,
        type: "invitation_accepted",
        title: "Invitation accepted",
        link: `/campaigns/${campaignDoc?.pub_id ?? inv.campaignId}/applicants`,
        meta: { invitationId: inv.pub_id },
      });
    }
    res.json(inv);
  }),
);

invitationsRouter.post(
  "/:id/decline",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const inv = /^[a-f0-9]{24}$/i.test(id)
      ? await InvitationModel.findOne({ $or: [{ pub_id: id }, { _id: id }] })
      : await InvitationModel.findOne({ pub_id: id });
    if (!inv) throw ApiError.notFound();
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
    const isBrandOwner = req.user!.role === "brand" && String(brand?._id) === String(inv.brandId);
    const isInvitee = req.user!.role === "creator" && String(creator?._id) === String(inv.creatorId);
    if (!isBrandOwner && !isInvitee) throw ApiError.forbidden();
    if (inv.status === "hired") throw ApiError.businessRule("Cannot decline a hired invitation");
    inv.status = "declined";
    inv.respondedAt = new Date();
    await inv.save();
    res.json(inv);
  }),
);

invitationsRouter.post(
  "/:id/hire",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const inv = /^[a-f0-9]{24}$/i.test(id)
      ? await InvitationModel.findOne({ $or: [{ pub_id: id }, { _id: id }] })
      : await InvitationModel.findOne({ pub_id: id });
    if (!inv) throw ApiError.notFound();
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(inv.brandId)) throw ApiError.forbidden();
    if (!["accepted", "applied"].includes(inv.status)) {
      throw ApiError.businessRule("Only accepted or applied creators can be hired");
    }

    const campaign = await CampaignModel.findById(inv.campaignId);
    if (!campaign) throw ApiError.notFound();
    if (campaign.hiredCount >= campaign.slots) throw ApiError.businessRule("All slots are filled");

    inv.status = "hired";
    inv.hiredAt = new Date();
    await inv.save();

    const hire = await HireModel.create({
      campaignId: campaign._id,
      creatorId: inv.creatorId,
      brandId: brand._id,
      invitationId: inv._id,
    });

    campaign.hiredCount += 1;
    if (campaign.status === "live") campaign.status = "in-progress";
    campaign.timeline.push({ label: "Creator hired", type: "hire", actorId: req.user!.sub, meta: { hireId: hire._id } });
    await campaign.save();
    businessCounter.labels("invitation.hired").inc();

    const hiredCreator = await CreatorModel.findById(inv.creatorId).lean();
    if (hiredCreator?.userId) {
      await notifyUser({
        userId: hiredCreator.userId,
        type: "hire",
        title: `Hired for ${campaign.name}`,
        link: `/campaigns/${campaign.pub_id}`,
        meta: { campaignId: campaign.pub_id, hireId: hire.pub_id ?? hire._id },
      });
    }

    res.json({
      invitation: inv,
      hire,
      slotsRemaining: Math.max(0, campaign.slots - campaign.hiredCount),
    });
  }),
);

invitationsRouter.post(
  "/:id/reinvite",
  requireAuth,
  requireRole("brand"),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const inv = /^[a-f0-9]{24}$/i.test(id)
      ? await InvitationModel.findOne({ $or: [{ pub_id: id }, { _id: id }] })
      : await InvitationModel.findOne({ pub_id: id });
    if (!inv) throw ApiError.notFound();
    const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
    if (!brand || String(brand._id) !== String(inv.brandId)) throw ApiError.forbidden();
    if (inv.status !== "declined") throw ApiError.businessRule("Only declined invitations can be re-invited");
    inv.status = "invited";
    inv.respondedAt = undefined as unknown as Date;
    await inv.save();
    res.json(inv);
  }),
);
