import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  ClipCampaignModel,
  ClipInvitationModel,
  ClipSubmissionModel,
  CreatorModel,
  logger,
  paginationQuerySchema,
  requireAuth,
  requireRole,
  serializeMediaValue,
  storedMediaInputSchema,
  UserModel,
  validate,
  PortfolioWorkModel,
} from "../lib/index.js";
import { notifyUser } from "../lib/email/notifyUser.js";
import { ThreadModel } from "../lib/models/thread.model.js";
import { CLIP_ACCESS_MODES, CLIP_PAY_MODELS, CLIP_PLATFORMS } from "../lib/models/clip-campaign.model.js";
import { calculateClipEarnings } from "../lib/clips/earnings.js";
import {
  assertClipHost,
  assertCreatorCanSubmit,
  getCreatorForUser,
  getCreatorInviteStatus,
  liveCampaignFilterForCreator,
} from "../lib/clips/host.js";
import { assertSufficientBalance } from "../lib/wallet/campaignBudget.js";
import {
  creditClipperPayout,
  debitClipCampaignBudget,
  ensureHostWallet,
  isClipCampaignEscrowReserved,
} from "../lib/wallet/clipCampaignBudget.js";

/** Clip campaigns always reserve budget from the host wallet (idempotent per campaign). */
async function reserveClipCampaignEscrow(userId: Types.ObjectId, campaignId: Types.ObjectId, budgetUSD: number) {
  if (budgetUSD <= 0) return;
  const wallet = await ensureHostWallet(userId);
  assertSufficientBalance(wallet.balanceUSD ?? 0, budgetUSD);
  await debitClipCampaignBudget({
    userId,
    walletId: wallet._id,
    campaignId,
    amountUSD: budgetUSD,
  });
}

export const clipCampaignsRouter = Router();

const createBody = z.object({
  title: z.string().min(1).max(160),
  brief: z.string().max(12000).optional(),
  sourceUrl: z.string().url().optional().or(z.literal("")),
  coverImageUrl: storedMediaInputSchema.optional(),
  payModel: z.enum(CLIP_PAY_MODELS),
  payRateUSD: z.number().min(0),
  budgetUSD: z.number().min(0),
  maxClipsPerClipper: z.number().int().min(1).max(100).optional(),
  allowedPlatforms: z.array(z.enum(CLIP_PLATFORMS)).optional(),
  accessMode: z.enum(CLIP_ACCESS_MODES).optional(),
  invitedCreatorIds: z.array(z.string().min(1)).optional(),
  endsAt: z.string().datetime().optional(),
});

const patchBody = createBody.partial();

const listQuery = paginationQuerySchema.extend({
  status: z.enum(["draft", "live", "paused", "completed", "all"]).optional(),
  mine: z.enum(["host", "submissions"]).optional(),
});

const submitBody = z.object({
  postUrl: z.string().url(),
  platform: z.enum(CLIP_PLATFORMS),
  caption: z.string().max(2000).optional(),
  reportedViews: z.number().int().min(0).optional(),
});

const reviewBody = z.object({
  verifiedViews: z.number().int().min(0).optional(),
  rejectionReason: z.string().max(2000).optional(),
});

const inviteCreatorsBody = z.object({
  creatorIds: z.array(z.string().min(1)).min(1),
});

async function resolveCreatorPubIds(pubIds: string[]): Promise<Types.ObjectId[]> {
  const rows = await CreatorModel.find({ pub_id: { $in: pubIds } }).select("_id").lean();
  if (rows.length !== pubIds.length) throw ApiError.businessRule("One or more creators were not found");
  return rows.map((r) => r._id as Types.ObjectId);
}

/** Public leaderboard ranked by verified views (then earned). */
async function buildCampaignLeaderboard(campaignId: Types.ObjectId, opts?: { limit?: number }) {
  const stats = await ClipSubmissionModel.aggregate([
    { $match: { campaignId } },
    {
      $group: {
        _id: "$creatorId",
        submissions: { $sum: 1 },
        approvedCount: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
        pendingCount: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
        totalViews: {
          $sum: {
            $ifNull: ["$verifiedViews", { $ifNull: ["$reportedViews", 0] }],
          },
        },
        earnedUSD: { $sum: { $ifNull: ["$earnedUSD", 0] } },
      },
    },
    { $sort: { totalViews: -1, earnedUSD: -1 } },
  ]);
  if (!stats.length) return [];

  const creatorOids = stats.map((s) => s._id as Types.ObjectId);
  const creators = await CreatorModel.find({ _id: { $in: creatorOids } })
    .select("pub_id name handle img")
    .lean();
  const creatorMap = new Map(creators.map((c) => [String(c._id), c]));

  const ranked = stats.map((s, i) => {
    const c = creatorMap.get(String(s._id));
    return {
      creatorId: c?.pub_id ?? String(s._id),
      creatorOid: String(s._id),
      name: c?.name ?? "Clipper",
      handle: c?.handle ?? "",
      img: serializeMediaValue(c?.img ?? "") ?? "",
      submissions: s.submissions as number,
      approvedCount: s.approvedCount as number,
      pendingCount: s.pendingCount as number,
      totalViews: s.totalViews as number,
      earnedUSD: s.earnedUSD as number,
      rank: i + 1,
    };
  });

  return opts?.limit ? ranked.slice(0, opts.limit) : ranked;
}

async function enrichCampaign(doc: Record<string, unknown>) {
  const hostName =
    doc.hostType === "brand" && doc.brandId
      ? (await BrandModel.findById(doc.brandId).lean())?.name
      : doc.hostType === "creator" && doc.creatorId
        ? (await CreatorModel.findById(doc.creatorId).lean())?.name
        : undefined;

  const invitedCreatorIds = (doc.invitedCreatorIds as Types.ObjectId[] | undefined) ?? [];
  let invitedCreators: { id: string; name: string; handle: string }[] | undefined;
  let invitedCreatorPubIds: string[] = [];
  if (invitedCreatorIds.length > 0) {
    const rows = await CreatorModel.find({ _id: { $in: invitedCreatorIds } })
      .select("pub_id name handle")
      .lean();
    invitedCreators = rows.map((c) => ({ id: c.pub_id, name: c.name, handle: c.handle }));
    invitedCreatorPubIds = rows.map((c) => c.pub_id);
  }

  const invitedCount = invitedCreatorIds.length;
  const remainingBudgetUSD = Math.max(0, Number(doc.budgetUSD ?? 0) - Number(doc.spentUSD ?? 0));
  const pubId = String(doc.pub_id ?? "");
  const hostUser = doc.hostUserId
    ? await UserModel.findById(doc.hostUserId).select("pub_id").lean()
    : null;
  const { _id: _mongoId, pub_id: _pub, hostUserId: _hostOid, ...rest } = doc;

  return {
    ...rest,
    // Expose public ids for routes/links (not Mongo ObjectIds).
    id: pubId,
    _id: pubId,
    pub_id: pubId,
    hostUserId: hostUser?.pub_id ?? String(doc.hostUserId ?? ""),
    coverImageUrl: serializeMediaValue((doc.coverImageUrl as string | undefined) ?? null) ?? undefined,
    invitedCreatorIds: invitedCreatorPubIds.length ? invitedCreatorPubIds : [],
    invitedCount,
    remainingBudgetUSD,
    hostName: hostName ?? "Host",
    ...(invitedCreators ? { invitedCreators } : {}),
  };
}

/** API shape: expose `cls_…` as `_id` / `id` (hide Mongo ObjectId). */
function toPublicSubmission(doc: Record<string, unknown>) {
  const pubId = String(doc.pub_id ?? "");
  const { _id: _mongoId, pub_id: _pub, ...rest } = doc;
  return {
    ...rest,
    id: pubId,
    _id: pubId,
    pub_id: pubId,
  };
}

function toPublicSubmissions(docs: Record<string, unknown>[]) {
  return docs.map((d) => toPublicSubmission(d));
}

/** Normalize clip chat threads for API responses (public ids + profile pics). */
async function hydrateClipThreads(threads: Record<string, unknown>[]) {
  if (!threads.length) return [];
  const userOids = new Set<Types.ObjectId>();
  for (const t of threads) {
    for (const p of (t.participants as { userId: Types.ObjectId }[] | undefined) ?? []) {
      userOids.add(p.userId);
    }
  }
  const [brands, creators] = await Promise.all([
    userOids.size
      ? BrandModel.find({ userId: { $in: [...userOids] } })
          .select("userId name logoUrl")
          .lean()
      : Promise.resolve([]),
    userOids.size
      ? CreatorModel.find({ userId: { $in: [...userOids] } })
          .select("userId name handle img")
          .lean()
      : Promise.resolve([]),
  ]);
  const brandByUser = new Map(brands.map((b) => [String(b.userId), b]));
  const creatorByUser = new Map(creators.map((c) => [String(c.userId), c]));

  return threads.map((t) => {
    const pubId = String(t.pub_id ?? "");
    const participants = ((t.participants as { userId: Types.ObjectId; role: string; img?: string }[]) ?? []).map(
      (p) => {
        const uid = String(p.userId);
        let raw = p.img ?? "";
        if (p.role === "brand") {
          const b = brandByUser.get(uid);
          if (b) raw = (raw && String(raw).trim()) || String(b.logoUrl ?? "");
        } else if (p.role === "creator") {
          const c = creatorByUser.get(uid);
          if (c) raw = (raw && String(raw).trim()) || String(c.img ?? "");
        }
        return { ...p, img: serializeMediaValue(raw) ?? "" };
      },
    );
    const { _id: _mongoId, ...rest } = t;
    return { ...rest, id: pubId, _id: pubId, pub_id: pubId, participants };
  });
}

clipCampaignsRouter.get(
  "/",
  requireAuth,
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const authUserId = req.authUserId!;
    const role = req.user!.role;
    const filter: Record<string, unknown> = {};

    if (q.mine === "host") {
      filter.hostUserId = authUserId;
    } else if (q.mine === "submissions") {
      const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
      if (!creator) {
        res.json({ data: [], meta: buildPaginationMeta(q.page, q.pageSize, 0) });
        return;
      }
      const campaignIds = await ClipSubmissionModel.distinct("campaignId", { creatorId: creator._id });
      if (!campaignIds.length) {
        res.json({ data: [], meta: buildPaginationMeta(q.page, q.pageSize, 0) });
        return;
      }
      filter._id = { $in: campaignIds };
    } else if (role === "creator") {
      const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
      if (!creator) {
        res.json({ data: [], meta: buildPaginationMeta(q.page, q.pageSize, 0) });
        return;
      }
      Object.assign(filter, liveCampaignFilterForCreator(creator._id));
    } else {
      filter.status = q.status && q.status !== "all" ? q.status : "live";
    }

    if (q.status && q.status !== "all" && q.mine !== "submissions" && role !== "creator") {
      filter.status = q.status;
    }

    const [rows, total] = await Promise.all([
      ClipCampaignModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      ClipCampaignModel.countDocuments(filter),
    ]);
    let data = await Promise.all(rows.map((r) => enrichCampaign(r as Record<string, unknown>)));

    // For creators browsing "campaigns I clipped for", attach per-campaign submission count/status.
    if (q.mine === "submissions" && req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: authUserId }).select("_id").lean();
      if (creator) {
        const campaignIds = rows.map((r) => r._id);
        const subs = await ClipSubmissionModel.find({
          campaignId: { $in: campaignIds },
          creatorId: creator._id,
        })
          .select("campaignId status reportedViews verifiedViews earnedUSD postUrl platform")
          .lean();
        const byCampaign = new Map(subs.map((s) => [String(s.campaignId), s]));
        data = data.map((c, i) => {
          const sub = byCampaign.get(String(rows[i]!._id));
          return {
            ...c,
            mySubmissionCount: sub ? 1 : 0,
            mySubmissionStatus: sub?.status ?? null,
            myEarnedUSD: sub?.earnedUSD ?? 0,
            myViews: sub?.verifiedViews ?? sub?.reportedViews ?? 0,
          };
        });
      }
    }

    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

clipCampaignsRouter.post(
  "/",
  requireAuth,
  requireRole("brand", "creator"),
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const host = await assertClipHost(req.authUserId!, req.user!.role);
    const body = req.body as z.infer<typeof createBody>;
    const accessMode = body.accessMode ?? (body.invitedCreatorIds?.length ? "invited" : "open");
    const invitedPubIds = body.invitedCreatorIds ?? [];
    const invitedCreatorIds = invitedPubIds.length ? await resolveCreatorPubIds(invitedPubIds) : [];
    if (accessMode === "invited" && invitedCreatorIds.length === 0) {
      throw ApiError.businessRule("Invite-only campaigns need at least one creator");
    }
    // Drafts are unpaid until publish — budget is reserved from the host wallet on publish.
    const doc = await ClipCampaignModel.create({
      ...body,
      sourceUrl: body.sourceUrl || undefined,
      hostType: host.hostType,
      hostUserId: host.hostUserId,
      brandId: host.brandId,
      creatorId: host.creatorId,
      accessMode,
      invitedCreatorIds,
      allowedPlatforms: body.allowedPlatforms ?? [...CLIP_PLATFORMS],
      endsAt: body.endsAt ? new Date(body.endsAt) : undefined,
      status: "draft",
    });

    res.status(201).json(await enrichCampaign(doc.toObject() as Record<string, unknown>));
  }),
);

clipCampaignsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const doc = await ClipCampaignModel.findOne(query).lean();
    if (!doc) throw ApiError.notFound();
    const out = await enrichCampaign(doc as Record<string, unknown>);
    if (req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      const mySubmission = creator
        ? await ClipSubmissionModel.findOne({ campaignId: doc._id, creatorId: creator._id }).lean()
        : null;
      const myCount = mySubmission ? 1 : 0;
      let myInviteStatus = creator ? await getCreatorInviteStatus(doc._id, creator._id) : null;
      if (
        !myInviteStatus &&
        creator &&
        doc.accessMode === "invited" &&
        (doc.invitedCreatorIds ?? []).some((oid) => oid.equals(creator._id))
      ) {
        myInviteStatus = "invited";
      }

      const leaderboard = await buildCampaignLeaderboard(doc._id);
      const myRank =
        creator && leaderboard.length
          ? (leaderboard.find((r) => r.creatorOid === String(creator._id))?.rank ?? null)
          : null;

      const myThread = creator
        ? await ThreadModel.findOne({
            kind: "clip",
            clipCampaignId: doc._id,
            creatorId: creator._id,
          })
            .select("pub_id")
            .lean()
        : null;

      res.json({
        ...out,
        mySubmissionCount: myCount,
        myInviteStatus,
        mySubmission: mySubmission ? toPublicSubmission(mySubmission as Record<string, unknown>) : null,
        myRank,
        myThreadId: myThread?.pub_id ?? null,
        leaderboard: leaderboard.slice(0, 10).map(({ creatorOid: _oid, ...row }) => row),
      });
      return;
    }

    // Hosts also get a compact leaderboard on detail for convenience.
    if (doc.hostUserId.equals(req.authUserId!)) {
      const leaderboard = await buildCampaignLeaderboard(doc._id, { limit: 10 });
      res.json({
        ...out,
        leaderboard: leaderboard.map(({ creatorOid: _oid, ...row }) => row),
      });
      return;
    }

    res.json(out);
  }),
);

/** Public leaderboard for a campaign (clippers + host). */
clipCampaignsRouter.get(
  "/:id/leaderboard",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound();

    const isHost = campaign.hostUserId.equals(req.authUserId!);
    if (!isHost && req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (!creator) throw ApiError.forbidden();
      if (campaign.accessMode === "invited") {
        const onList = (campaign.invitedCreatorIds ?? []).some((oid) => oid.equals(creator._id));
        if (!onList) throw ApiError.forbidden();
      }
    } else if (!isHost) {
      throw ApiError.forbidden();
    }

    const leaderboard = await buildCampaignLeaderboard(campaign._id);
    let myRank: number | null = null;
    if (req.user!.role === "creator" && !isHost) {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).select("_id").lean();
      myRank = creator
        ? (leaderboard.find((r) => r.creatorOid === String(creator._id))?.rank ?? null)
        : null;
    }

    res.json({
      data: leaderboard.map(({ creatorOid: _oid, ...row }) => row),
      myRank,
    });
  }),
);

clipCampaignsRouter.patch(
  "/:id",
  requireAuth,
  requireRole("brand", "creator"),
  validate({ body: patchBody }),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const doc = await ClipCampaignModel.findOne(query);
    if (!doc) throw ApiError.notFound();
    if (!doc.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();
    if (doc.status !== "draft" && doc.status !== "paused") {
      throw ApiError.businessRule("Only draft or paused campaigns can be edited");
    }
    const body = req.body as z.infer<typeof patchBody>;
    const patch: Record<string, unknown> = {
      ...body,
      sourceUrl: body.sourceUrl === "" ? undefined : body.sourceUrl,
      endsAt: body.endsAt ? new Date(body.endsAt) : doc.endsAt,
    };
    if (body.invitedCreatorIds?.length) {
      patch.invitedCreatorIds = await resolveCreatorPubIds(body.invitedCreatorIds);
    }
    Object.assign(doc, patch);
    await doc.save();
    res.json(await enrichCampaign(doc.toObject() as Record<string, unknown>));
  }),
);

clipCampaignsRouter.post(
  "/:id/publish",
  requireAuth,
  requireRole("brand", "creator"),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const doc = await ClipCampaignModel.findOne(query);
    if (!doc) throw ApiError.notFound();
    if (!doc.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();
    if (doc.status !== "draft" && doc.status !== "paused") {
      throw ApiError.businessRule("Campaign is already published");
    }
    const budget = doc.budgetUSD ?? 0;
    if (budget > 0 && !(await isClipCampaignEscrowReserved(doc._id))) {
      const wallet = await ensureHostWallet(req.authUserId!);
      assertSufficientBalance(wallet.balanceUSD ?? 0, budget);
    }
    // Debit host wallet (no-op if this campaign was already funded).
    await reserveClipCampaignEscrow(req.authUserId!, doc._id, budget);
    doc.status = "live";
    doc.startsAt = doc.startsAt ?? new Date();
    await doc.save();
    res.json(await enrichCampaign(doc.toObject() as Record<string, unknown>));
  }),
);

/** Invite creators as clippers — max 20 per batch. Creates invite records + clip chat threads. */
clipCampaignsRouter.post(
  "/:id/invite-creators",
  requireAuth,
  requireRole("brand", "creator"),
  validate({ body: inviteCreatorsBody }),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const doc = await ClipCampaignModel.findOne(query);
    if (!doc) throw ApiError.notFound();
    if (!doc.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();
    const { creatorIds } = req.body as z.infer<typeof inviteCreatorsBody>;
    if (creatorIds.length > 20) {
      throw ApiError.businessRule("You can invite at most 20 creators at a time");
    }
    const resolvedIds = await resolveCreatorPubIds(creatorIds);

    const existingSet = new Set((doc.invitedCreatorIds ?? []).map(String));
    const newCreatorOids = resolvedIds.filter((oid) => !existingSet.has(String(oid)));
    const merged = [...new Set([...(doc.invitedCreatorIds ?? []), ...resolvedIds])];
    doc.invitedCreatorIds = merged;
    doc.accessMode = "invited";
    await doc.save();

    const createdThreadIds: string[] = [];
    if (newCreatorOids.length > 0) {
      const creators = await CreatorModel.find({ _id: { $in: newCreatorOids } })
        .select("_id userId name handle img")
        .lean();
      const hostCreator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      const hostBrand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
      const hostParticipant = hostBrand
        ? { userId: hostBrand.userId, role: "brand" as const, name: hostBrand.name, img: hostBrand.logoUrl ?? "" }
        : hostCreator
          ? {
              userId: hostCreator.userId,
              role: "creator" as const,
              name: hostCreator.name,
              handle: hostCreator.handle,
              img: hostCreator.img ?? "",
            }
          : null;

      for (const c of creators) {
        await ClipInvitationModel.findOneAndUpdate(
          { campaignId: doc._id, creatorId: c._id },
          {
            $setOnInsert: {
              campaignId: doc._id,
              creatorId: c._id,
              creatorUserId: c.userId,
              hostUserId: doc.hostUserId,
              status: "invited",
            },
          },
          { upsert: true, new: true },
        );

        let thread = await ThreadModel.findOne({
          kind: "clip",
          clipCampaignId: doc._id,
          creatorId: c._id,
        });
        if (!thread) {
          const participants = [
            ...(hostParticipant ? [hostParticipant] : []),
            { userId: c.userId, role: "creator" as const, name: c.name, handle: c.handle, img: c.img ?? "" },
          ];
          thread = await ThreadModel.create({
            kind: "clip",
            clipCampaignId: doc._id,
            creatorId: c._id,
            ...(hostBrand ? { brandId: hostBrand._id } : {}),
            participantUserIds: participants.map((p) => p.userId),
            participants,
            preview: `Clip campaign: ${doc.title}`,
          });
        }
        createdThreadIds.push(String(thread.pub_id));

        notifyUser({
          userId: c.userId,
          type: "clip_campaign_invite",
          title: `You've been invited to clip: ${doc.title}`,
          body: `You received a clip campaign invitation from ${hostParticipant?.name ?? "a host"}. Accept the invite to get the job and submit your clip.`,
          link: `/clips/${doc.pub_id}`,
          meta: {
            campaignId: String(doc._id),
            campaignTitle: doc.title,
            payRateUSD: doc.payRateUSD,
            payModel: doc.payModel,
          },
        }).catch((err) => {
          logger.warn("Failed to send clip campaign invite notification", {
            creatorUserId: String(c.userId),
            campaignId: String(doc._id),
            err: err instanceof Error ? err.message : String(err),
          });
        });
      }
    }

    const enriched = await enrichCampaign(doc.toObject() as Record<string, unknown>);
    res.json({ ...enriched, createdThreadIds });
  }),
);

/** Creator accepts a clip invite — then they can submit. */
clipCampaignsRouter.post(
  "/:id/accept-invite",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query);
    if (!campaign) throw ApiError.notFound();
    if (campaign.status !== "live") throw ApiError.businessRule("Campaign is not live");
    const creator = await getCreatorForUser(req.authUserId!);
    const onList = (campaign.invitedCreatorIds ?? []).some((oid) => oid.equals(creator._id));
    if (!onList) throw ApiError.forbidden("You were not invited to this campaign");

    let invite = await ClipInvitationModel.findOne({ campaignId: campaign._id, creatorId: creator._id });
    if (!invite) {
      invite = await ClipInvitationModel.create({
        campaignId: campaign._id,
        creatorId: creator._id,
        creatorUserId: req.authUserId!,
        hostUserId: campaign.hostUserId,
        status: "invited",
      });
    }
    if (invite.status === "accepted") {
      res.json({ status: "accepted", campaign: await enrichCampaign(campaign.toObject() as Record<string, unknown>) });
      return;
    }

    invite.status = "accepted";
    invite.respondedAt = new Date();
    await invite.save();

    notifyUser({
      userId: campaign.hostUserId,
      type: "clip_campaign_invite_accepted",
      title: `${creator.name} accepted your clip invite`,
      body: `${creator.name} accepted the invitation for “${campaign.title}” and can now submit clips.`,
      link: `/clips/${campaign.pub_id}/manage`,
      meta: { campaignId: String(campaign._id), creatorId: creator.pub_id },
    }).catch(() => undefined);

    res.json({
      status: "accepted",
      campaign: await enrichCampaign(campaign.toObject() as Record<string, unknown>),
    });
  }),
);

/** Creator declines a clip invite. */
clipCampaignsRouter.post(
  "/:id/decline-invite",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query);
    if (!campaign) throw ApiError.notFound();
    const creator = await getCreatorForUser(req.authUserId!);
    const onList = (campaign.invitedCreatorIds ?? []).some((oid) => oid.equals(creator._id));
    if (!onList) throw ApiError.forbidden("You were not invited to this campaign");

    let invite = await ClipInvitationModel.findOne({ campaignId: campaign._id, creatorId: creator._id });
    if (!invite) {
      invite = await ClipInvitationModel.create({
        campaignId: campaign._id,
        creatorId: creator._id,
        creatorUserId: req.authUserId!,
        hostUserId: campaign.hostUserId,
        status: "invited",
      });
    }
    if (invite.status === "accepted") {
      throw ApiError.businessRule("You already accepted this invitation");
    }

    invite.status = "declined";
    invite.respondedAt = new Date();
    await invite.save();
    res.json({ status: "declined" });
  }),
);

clipCampaignsRouter.get(
  "/:id/submissions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound();
    const isHost = campaign.hostUserId.equals(req.authUserId!);
    const filter: Record<string, unknown> = { campaignId: campaign._id };
    if (!isHost) {
      if (req.user!.role !== "creator") throw ApiError.forbidden();
      filter.creatorUserId = req.authUserId!;
    }
    const rows = await ClipSubmissionModel.find(filter).sort({ createdAt: -1 }).lean();

    // Backfill wallet credits for approved clips that missed payout (e.g. PAYMENT_MODE=direct).
    if (isHost) {
      await Promise.all(
        rows
          .filter((s) => s.status === "approved" && (s.earnedUSD ?? 0) > 0)
          .map((s) =>
            creditClipperPayout({
              creatorUserId: s.creatorUserId,
              campaignId: campaign._id,
              submissionId: s._id,
              amountUSD: s.earnedUSD ?? 0,
              submissionPubId: s.pub_id,
              campaignTitle: campaign.title,
            }),
          ),
      );
    }

    res.json({ data: toPublicSubmissions(rows as Record<string, unknown>[]) });
  }),
);

clipCampaignsRouter.post(
  "/:id/submissions",
  requireAuth,
  requireRole("creator"),
  validate({ body: submitBody }),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound();
    if (campaign.status !== "live") throw ApiError.businessRule("Campaign is not accepting clips");
    if (campaign.endsAt && campaign.endsAt < new Date()) {
      throw ApiError.businessRule("Campaign has ended");
    }
    const creator = await getCreatorForUser(req.authUserId!);
    await assertCreatorCanSubmit(campaign, creator, req.authUserId!);
    const body = req.body as z.infer<typeof submitBody>;
    if (!campaign.allowedPlatforms?.includes(body.platform)) {
      throw ApiError.businessRule(`Platform ${body.platform} is not allowed for this campaign`);
    }
    // One submission per clipper per campaign (product rule).
    const existingCount = await ClipSubmissionModel.countDocuments({
      campaignId: campaign._id,
      creatorId: creator._id,
    });
    if (existingCount >= 1) {
      throw ApiError.businessRule("You already submitted a clip for this campaign");
    }
    try {
      const submission = await ClipSubmissionModel.create({
        campaignId: campaign._id,
        creatorId: creator._id,
        creatorUserId: req.authUserId!,
        postUrl: body.postUrl,
        platform: body.platform,
        caption: body.caption,
        reportedViews: body.reportedViews ?? 0,
      });
      await ClipCampaignModel.updateOne({ _id: campaign._id }, { $inc: { submissionCount: 1 } });
      await CreatorModel.updateOne({ _id: creator._id }, { $inc: { "clipStats.submissions": 1 } });
      res.status(201).json(toPublicSubmission(submission.toObject() as Record<string, unknown>));
    } catch (e: unknown) {
      if ((e as { code?: number }).code === 11000) {
        throw ApiError.conflict("You already submitted a clip for this campaign");
      }
      throw e;
    }
  }),
);

clipCampaignsRouter.post(
  "/submissions/:submissionId/approve",
  requireAuth,
  requireRole("brand", "creator"),
  validate({ body: reviewBody }),
  asyncHandler(async (req, res) => {
    const submissionId = req.params.submissionId;
    const query = /^[a-f0-9]{24}$/i.test(submissionId)
      ? { $or: [{ pub_id: submissionId }, { _id: submissionId }] }
      : { pub_id: submissionId };
    const submission = await ClipSubmissionModel.findOne(query);
    if (!submission) throw ApiError.notFound();
    const campaign = await ClipCampaignModel.findById(submission.campaignId);
    if (!campaign) throw ApiError.notFound();
    if (!campaign.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();
    if (submission.status !== "pending") throw ApiError.businessRule("Submission already reviewed");

    const body = req.body as z.infer<typeof reviewBody>;
    const verifiedViews = body.verifiedViews ?? submission.reportedViews ?? 0;
    submission.verifiedViews = verifiedViews;
    const earnedUSD = calculateClipEarnings(campaign, submission, verifiedViews);
    const remaining = (campaign.budgetUSD ?? 0) - (campaign.spentUSD ?? 0);
    if (earnedUSD > remaining + 0.001) {
      throw ApiError.businessRule(
        `Insufficient campaign budget (need $${earnedUSD.toFixed(2)}, remaining $${remaining.toFixed(2)})`,
      );
    }

    submission.status = "approved";
    submission.earnedUSD = earnedUSD;
    submission.reviewedAt = new Date();
    submission.reviewerUserId = req.user!.sub;
    await submission.save();

    // Automatically add approved work to creator's portfolio
    try {
      await PortfolioWorkModel.create({
        creatorId: submission.creatorId,
        creatorUserId: submission.creatorUserId,
        title: `Campaign Work: ${campaign.title}`,
        description: submission.caption || `Delivered campaign content for ${campaign.title} on Bilva.`,
        link: submission.postUrl,
        platform: submission.platform,
        metrics: {
          likes: 0,
          comments: 0,
          views: submission.verifiedViews ?? submission.reportedViews ?? 0,
          shares: 0,
          fetchedAt: new Date(),
        },
        media: [{ url: "https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=800", type: "image" }],
        isBilwaWork: true,
        verificationStatus: "approved",
        verifiedAt: new Date(),
        reviewedBy: req.user!.sub,
      });
    } catch (err) {
      logger.error("[clip-campaigns:approve] failed to auto-add portfolio item", { err: err instanceof Error ? err.message : String(err) });
    }


    await ClipCampaignModel.updateOne(
      { _id: campaign._id },
      { $inc: { spentUSD: earnedUSD, approvedCount: 1 } },
    );

    // Host budget is always reserved on create — always credit the clipper on approve.
    if (earnedUSD > 0) {
      await creditClipperPayout({
        creatorUserId: submission.creatorUserId,
        campaignId: campaign._id,
        submissionId: submission._id,
        amountUSD: earnedUSD,
        submissionPubId: submission.pub_id,
        campaignTitle: campaign.title,
      });
    }

    await CreatorModel.updateOne(
      { _id: submission.creatorId },
      {
        $inc: {
          "clipStats.approved": 1,
          "clipStats.totalEarnedUSD": earnedUSD,
          "clipStats.totalViews": verifiedViews,
        },
      },
    );

    res.json(toPublicSubmission(submission.toObject() as Record<string, unknown>));
  }),
);

clipCampaignsRouter.post(
  "/submissions/:submissionId/reject",
  requireAuth,
  requireRole("brand", "creator"),
  validate({ body: reviewBody }),
  asyncHandler(async (req, res) => {
    const submissionId = req.params.submissionId;
    const query = /^[a-f0-9]{24}$/i.test(submissionId)
      ? { $or: [{ pub_id: submissionId }, { _id: submissionId }] }
      : { pub_id: submissionId };
    const submission = await ClipSubmissionModel.findOne(query);
    if (!submission) throw ApiError.notFound();
    const campaign = await ClipCampaignModel.findById(submission.campaignId);
    if (!campaign) throw ApiError.notFound();
    if (!campaign.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();
    if (submission.status !== "pending") throw ApiError.businessRule("Submission already reviewed");

    submission.status = "rejected";
    submission.reviewedAt = new Date();
    submission.reviewerUserId = req.user!.sub;
    submission.rejectionReason = (req.body as z.infer<typeof reviewBody>).rejectionReason;
    await submission.save();
    res.json(toPublicSubmission(submission.toObject() as Record<string, unknown>));
  }),
);

/* ────────────── Clippers (ranking list for manage dashboard) ────────────── */
clipCampaignsRouter.get(
  "/:id/clippers",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound();
    if (!campaign.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();

    const invitedIds = campaign.invitedCreatorIds ?? [];
    if (!invitedIds.length) {
      res.json({ data: [] });
      return;
    }
    const creators = await CreatorModel.find({ _id: { $in: invitedIds } })
      .select("pub_id name handle img userId")
      .lean();

    const stats = await ClipSubmissionModel.aggregate([
      { $match: { campaignId: campaign._id, creatorId: { $in: invitedIds } } },
      {
        $group: {
          _id: "$creatorId",
          submissions: { $sum: 1 },
          approvedCount: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
          totalViews: { $sum: { $ifNull: ["$verifiedViews", 0] } },
          earnedUSD: { $sum: { $ifNull: ["$earnedUSD", 0] } },
        },
      },
    ]);
    const statsMap = new Map(stats.map((s: Record<string, unknown>) => [String(s._id), s]));

    const [threads, invites] = await Promise.all([
      ThreadModel.find({ kind: "clip", clipCampaignId: campaign._id }).select("pub_id creatorId").lean(),
      ClipInvitationModel.find({ campaignId: campaign._id, creatorId: { $in: invitedIds } })
        .select("creatorId status")
        .lean(),
    ]);
    const threadMap = new Map(threads.map((t) => [String(t.creatorId), t.pub_id]));
    const inviteMap = new Map(invites.map((i) => [String(i.creatorId), i.status]));

    const clippers = creators.map((c) => {
      const s = (statsMap.get(String(c._id)) ?? {}) as Record<string, number>;
      return {
        creatorId: c.pub_id,
        name: c.name,
        handle: c.handle,
        img: serializeMediaValue(c.img ?? "") ?? "",
        inviteStatus: (inviteMap.get(String(c._id)) ?? "invited") as "invited" | "accepted" | "declined",
        submissions: s.submissions ?? 0,
        approvedCount: s.approvedCount ?? 0,
        totalViews: s.totalViews ?? 0,
        earnedUSD: s.earnedUSD ?? 0,
        threadId: threadMap.get(String(c._id)) ?? null,
      };
    });

    // Sort by totalViews desc for ranking
    clippers.sort((a, b) => b.totalViews - a.totalViews);
    clippers.forEach((c, i) => (c as Record<string, unknown>).rank = i + 1);

    res.json({ data: clippers });
  }),
);

/* ────────────── Campaign stats (dashboard) ────────────── */
clipCampaignsRouter.get(
  "/:id/stats",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound();
    if (!campaign.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();

    const [totalSubmissions, totalApproved, viewsAgg] = await Promise.all([
      ClipSubmissionModel.countDocuments({ campaignId: campaign._id }),
      ClipSubmissionModel.countDocuments({ campaignId: campaign._id, status: "approved" }),
      ClipSubmissionModel.aggregate([
        { $match: { campaignId: campaign._id, status: "approved" } },
        { $group: { _id: null, totalViews: { $sum: { $ifNull: ["$verifiedViews", 0] } } } },
      ]),
    ]);

    res.json({
      totalSubmissions,
      totalApproved,
      totalViews: viewsAgg[0]?.totalViews ?? 0,
      totalSpentUSD: campaign.spentUSD ?? 0,
      budgetRemainingUSD: (campaign.budgetUSD ?? 0) - (campaign.spentUSD ?? 0),
      budgetUSD: campaign.budgetUSD ?? 0,
    });
  }),
);

/* ────────────── Clip threads for a campaign ────────────── */
clipCampaignsRouter.get(
  "/:id/threads",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id)
      ? { $or: [{ pub_id: id }, { _id: id }] }
      : { pub_id: id };
    const campaign = await ClipCampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound();
    if (!campaign.hostUserId.equals(req.authUserId!)) throw ApiError.forbidden();

    const threads = await ThreadModel.find({ kind: "clip", clipCampaignId: campaign._id })
      .sort({ lastMessageAt: -1 })
      .lean();
    res.json({ data: await hydrateClipThreads(threads as Record<string, unknown>[]) });
  }),
);
