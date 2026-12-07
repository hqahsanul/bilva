import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  optionalAuth,
  CommunityGroupJoinRequestModel,
  CommunityGroupMemberModel,
  CommunityGroupModel,
  CreatorCollaborationModel,
  CreatorFollowModel,
  CreatorModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  requireRole,
  serializeMediaFields,
  Topics,
  validate,
} from "../lib/index.js";
import { requireCreatorByRef, toApiId } from "../lib/db/lookup.js";
import { requireCreatorForUser } from "../lib/community/creator-context.js";

const toCreatorApi = (doc: Record<string, unknown> & { pub_id: string }) =>
  toApiId(serializeMediaFields(doc));

export const communityRouter = Router();

const creatorIdRef = z.union([
  z.string().regex(/^cre_[A-Za-z0-9]+$/),
  z.string().regex(/^[a-f0-9]{24}$/i),
]);

const creatorIdParams = z.object({
  creatorId: creatorIdRef,
});

const groupIdParams = z.object({
  groupId: z.string().regex(/^cgr_[A-Za-z0-9]+$/).max(64),
});

const joinRequestIdParams = groupIdParams.extend({
  requestId: z.string().regex(/^cgj_[A-Za-z0-9]+$/).max(64),
});

const collaborationIdParams = z.object({
  id: z.string().regex(/^ccb_[A-Za-z0-9]+$/).max(64),
});

const createCollaborationBody = z.object({
  toCreatorId: z.string().regex(/^cre_[A-Za-z0-9]+$/),
  message: z.string().min(1).max(5000),
});

const createGroupBody = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(5000).optional().default(""),
  visibility: z.enum(["public", "private"]).default("public"),
  tags: z.array(z.string().max(40)).max(20).optional().default([]),
});

const joinGroupBody = z.object({
  message: z.string().max(2000).optional(),
});

const listGroupsQuery = paginationQuerySchema.extend({
  q: z.string().max(120).optional(),
});

const parseDiscoverTags = (raw: string | string[] | undefined): string[] | undefined => {
  if (!raw) return undefined;
  const list = (Array.isArray(raw) ? raw : raw.split(","))
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return list.length ? [...new Set(list)] : undefined;
};

async function requireCreatorByPubId(pubId: string) {
  return requireCreatorByRef(pubId);
}

async function requireGroupByPubId(pubId: string) {
  const group = await CommunityGroupModel.findOne({ pub_id: pubId });
  if (!group) throw ApiError.notFound("Group not found");
  return group;
}

const discoverCreatorsQuery = paginationQuerySchema.extend({
  city: z.string().optional(),
  country: z.string().optional(),
  category: z.string().optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  sort: z.enum(["relevance", "followers", "newest"]).default("relevance"),
});

communityRouter.get(
  "/discover/creators",
  validate({ query: discoverCreatorsQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof discoverCreatorsQuery>;
    const filter: Record<string, unknown> = {};
    if (q.category && q.category !== "All") filter.category = q.category;
    if (q.country && q.country !== "All") filter.country = q.country;
    if (q.city && q.city !== "All") filter.city = q.city;
    const tagList = parseDiscoverTags(q.tags);
    if (tagList?.length) filter.tags = { $in: tagList };

    const sort: Record<string, 1 | -1> =
      q.sort === "followers"
        ? { followers: -1 }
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
    res.json({
      data: data.map((d) => toCreatorApi(d as Record<string, unknown> & { pub_id: string })),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

communityRouter.get(
  "/creators/:creatorId/follow-stats",
  optionalAuth,
  validate({ params: creatorIdParams }),
  asyncHandler(async (req, res) => {
    const { creatorId } = req.params as z.infer<typeof creatorIdParams>;
    const target = await requireCreatorByPubId(creatorId);
    const [followers, following] = await Promise.all([
      CreatorFollowModel.countDocuments({ followingCreatorId: target._id }),
      CreatorFollowModel.countDocuments({ followerCreatorId: target._id }),
    ]);
    let isFollowing = false;
    if (req.user?.role === "creator" && req.authUserId) {
      const me = await CreatorModel.findOne({ userId: req.authUserId }).select("_id").lean();
      if (me) {
        isFollowing = Boolean(
          await CreatorFollowModel.exists({ followerCreatorId: me._id, followingCreatorId: target._id }),
        );
      }
    }
    res.json({ creatorId, followers, following, isFollowing });
  }),
);

communityRouter.use(requireAuth, requireRole("creator"));

communityRouter.post(
  "/creators/:creatorId/follow",
  validate({ params: creatorIdParams }),
  asyncHandler(async (req, res) => {
    const { creatorId: followingCreatorPubId } = req.params as z.infer<typeof creatorIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const target = await requireCreatorByPubId(followingCreatorPubId);
    if (me._id.equals(target._id)) throw ApiError.badRequest("Cannot follow yourself");
    const existing = await CreatorFollowModel.findOne({
      followerCreatorId: me._id,
      followingCreatorId: target._id,
    }).lean();
    if (existing) {
      res.json(existing);
      return;
    }
    try {
      const doc = await CreatorFollowModel.create({
        followerCreatorId: me._id,
        followingCreatorId: target._id,
      });
      res.status(201).json(doc);
    } catch (e: unknown) {
      const code = (e as { code?: number }).code;
      if (code === 11_000 || code === 11000) {
        const dup = await CreatorFollowModel.findOne({
          followerCreatorId: me._id,
          followingCreatorId: target._id,
        }).lean();
        if (dup) {
          res.json(dup);
          return;
        }
        throw ApiError.conflict("Already following this creator");
      }
      throw e;
    }
  }),
);

communityRouter.delete(
  "/creators/:creatorId/follow",
  validate({ params: creatorIdParams }),
  asyncHandler(async (req, res) => {
    const { creatorId: followingCreatorPubId } = req.params as z.infer<typeof creatorIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const target = await requireCreatorByPubId(followingCreatorPubId);
    const removed = await CreatorFollowModel.findOneAndDelete({
      followerCreatorId: me._id,
      followingCreatorId: target._id,
    });
    if (!removed) throw ApiError.notFound("Not following this creator");
    res.status(204).send();
  }),
);

communityRouter.get(
  "/me/following",
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const me = await requireCreatorForUser(req.authUserId!);
    const q = req.query as unknown as { page: number; pageSize: number };
    const filter = { followerCreatorId: me._id };
    const [rows, total] = await Promise.all([
      CreatorFollowModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CreatorFollowModel.countDocuments(filter),
    ]);
    const ids = rows.map((r) => r.followingCreatorId);
    const creators = ids.length ? await CreatorModel.find({ _id: { $in: ids } }).lean() : [];
    const byId = new Map(creators.map((c) => [String(c._id), c]));
    res.json({
      data: rows.map((r) => ({ follow: r, creator: byId.get(String(r.followingCreatorId)) ?? null })),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

communityRouter.get(
  "/me/followers",
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const me = await requireCreatorForUser(req.authUserId!);
    const q = req.query as unknown as { page: number; pageSize: number };
    const filter = { followingCreatorId: me._id };
    const [rows, total] = await Promise.all([
      CreatorFollowModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CreatorFollowModel.countDocuments(filter),
    ]);
    const ids = rows.map((r) => r.followerCreatorId);
    const creators = ids.length ? await CreatorModel.find({ _id: { $in: ids } }).lean() : [];
    const byId = new Map(creators.map((c) => [String(c._id), c]));
    res.json({
      data: rows.map((r) => ({ follow: r, creator: byId.get(String(r.followerCreatorId)) ?? null })),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

communityRouter.post(
  "/collaborations",
  validate({ body: createCollaborationBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createCollaborationBody>;
    const me = await requireCreatorForUser(req.authUserId!);
    const target = await requireCreatorByPubId(body.toCreatorId);
    if (me._id.equals(target._id)) throw ApiError.badRequest("Cannot collaborate with yourself");

    try {
      const doc = await CreatorCollaborationModel.create({
        fromCreatorId: me._id,
        toCreatorId: target._id,
        message: body.message,
        status: "pending",
      });
      await publish(Topics.NotificationCreate, {
        userId: target.userId,
        type: "creator_collaboration_request",
        title: "Collaboration request",
        body: `${me.name} wants to collaborate`,
        link: `/community/collaborations`,
        meta: { collaborationId: doc._id, fromCreatorId: me._id },
      });
      res.status(201).json(doc);
    } catch (e: unknown) {
      const code = (e as { code?: number }).code;
      if (code === 11_000 || code === 11000) {
        throw ApiError.conflict("A pending or active collaboration already exists with this creator");
      }
      throw e;
    }
  }),
);

communityRouter.get(
  "/collaborations/incoming",
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const me = await requireCreatorForUser(req.authUserId!);
    const q = req.query as unknown as { page: number; pageSize: number };
    const filter = { toCreatorId: me._id };
    const [data, total] = await Promise.all([
      CreatorCollaborationModel.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(),
      CreatorCollaborationModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

communityRouter.get(
  "/collaborations/outgoing",
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const me = await requireCreatorForUser(req.authUserId!);
    const q = req.query as unknown as { page: number; pageSize: number };
    const filter = { fromCreatorId: me._id };
    const [data, total] = await Promise.all([
      CreatorCollaborationModel.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(),
      CreatorCollaborationModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

communityRouter.post(
  "/collaborations/:id/accept",
  validate({ params: collaborationIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof collaborationIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const doc = await CreatorCollaborationModel.findOne({ pub_id: id, toCreatorId: me._id, status: "pending" });
    if (!doc) throw ApiError.notFound("Collaboration request not found");
    doc.status = "accepted";
    doc.respondedAt = new Date();
    await doc.save();
    res.json(doc);
  }),
);

communityRouter.post(
  "/collaborations/:id/decline",
  validate({ params: collaborationIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof collaborationIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const doc = await CreatorCollaborationModel.findOne({ pub_id: id, toCreatorId: me._id, status: "pending" });
    if (!doc) throw ApiError.notFound("Collaboration request not found");
    doc.status = "declined";
    doc.respondedAt = new Date();
    await doc.save();
    res.json(doc);
  }),
);

communityRouter.delete(
  "/collaborations/:id",
  validate({ params: collaborationIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof collaborationIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const doc = await CreatorCollaborationModel.findOne({
      pub_id: id,
      fromCreatorId: me._id,
      status: "pending",
    });
    if (!doc) throw ApiError.notFound("Collaboration request not found");
    doc.status = "cancelled";
    await doc.save();
    res.status(204).send();
  }),
);

communityRouter.post(
  "/groups",
  validate({ body: createGroupBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createGroupBody>;
    const me = await requireCreatorForUser(req.authUserId!);
    const group = await CommunityGroupModel.create({
      name: body.name,
      description: body.description ?? "",
      visibility: body.visibility,
      ownerCreatorId: me._id,
      memberCount: 1,
      tags: body.tags ?? [],
    });
    await CommunityGroupMemberModel.create({
      groupId: group._id,
      creatorId: me._id,
      role: "owner",
    });
    res.status(201).json(group);
  }),
);

communityRouter.get(
  "/groups",
  validate({ query: listGroupsQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listGroupsQuery>;
    const filter: Record<string, unknown> = { visibility: "public" };
    if (q.q?.trim()) filter.name = { $regex: q.q.trim(), $options: "i" };
    const [data, total] = await Promise.all([
      CommunityGroupModel.find(filter)
        .sort({ memberCount: -1, createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CommunityGroupModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

communityRouter.get(
  "/groups/:groupId",
  validate({ params: groupIdParams }),
  asyncHandler(async (req, res) => {
    const { groupId: groupPubId } = req.params as z.infer<typeof groupIdParams>;
    const group = await CommunityGroupModel.findOne({ pub_id: groupPubId }).lean();
    if (!group) throw ApiError.notFound("Group not found");
    if (group.visibility === "private") {
      const me = await requireCreatorForUser(req.authUserId!);
      const member = await CommunityGroupMemberModel.exists({ groupId: group._id, creatorId: me._id });
      if (!member) throw ApiError.notFound("Group not found");
    }
    res.json(group);
  }),
);

communityRouter.post(
  "/groups/:groupId/join-requests",
  validate({ params: groupIdParams, body: joinGroupBody }),
  asyncHandler(async (req, res) => {
    const { groupId: groupPubId } = req.params as z.infer<typeof groupIdParams>;
    const body = req.body as z.infer<typeof joinGroupBody>;
    const me = await requireCreatorForUser(req.authUserId!);
    const group = await requireGroupByPubId(groupPubId);
    const groupId = group._id;
    if (await CommunityGroupMemberModel.exists({ groupId, creatorId: me._id })) {
      throw ApiError.conflict("Already a member of this group");
    }
    if (group.visibility === "public") {
      await CommunityGroupMemberModel.create({ groupId, creatorId: me._id, role: "member" });
      await CommunityGroupModel.updateOne({ _id: groupId }, { $inc: { memberCount: 1 } });
      res.status(201).json({ joined: true, membership: { groupId, creatorId: me._id } });
      return;
    }
    try {
      const doc = await CommunityGroupJoinRequestModel.create({
        groupId,
        creatorId: me._id,
        message: body.message,
        status: "pending",
      });
      res.status(201).json({ joined: false, request: doc });
    } catch (e: unknown) {
      const code = (e as { code?: number }).code;
      if (code === 11_000 || code === 11000) throw ApiError.conflict("Join request already pending");
      throw e;
    }
  }),
);

communityRouter.get(
  "/groups/:groupId/join-requests",
  validate({ params: groupIdParams, query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const { groupId: groupPubId } = req.params as z.infer<typeof groupIdParams>;
    const q = req.query as unknown as { page: number; pageSize: number };
    const me = await requireCreatorForUser(req.authUserId!);
    const group = await CommunityGroupModel.findOne({ pub_id: groupPubId }).lean();
    if (!group || !group.ownerCreatorId.equals(me._id)) throw ApiError.notFound("Group not found");
    const filter = { groupId: group._id, status: "pending" };
    const [data, total] = await Promise.all([
      CommunityGroupJoinRequestModel.find(filter)
        .sort({ createdAt: 1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CommunityGroupJoinRequestModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

communityRouter.post(
  "/groups/:groupId/join-requests/:requestId/approve",
  validate({ params: joinRequestIdParams }),
  asyncHandler(async (req, res) => {
    const { groupId: groupPubId, requestId } = req.params as z.infer<typeof joinRequestIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const group = await requireGroupByPubId(groupPubId);
    if (!group.ownerCreatorId.equals(me._id)) throw ApiError.notFound("Group not found");
    const jr = await CommunityGroupJoinRequestModel.findOne({ _id: requestId, groupId: group._id, status: "pending" });
    if (!jr) throw ApiError.notFound("Join request not found");
    jr.status = "approved";
    jr.reviewedAt = new Date();
    jr.reviewedByCreatorId = me._id;
    await jr.save();
    const exists = await CommunityGroupMemberModel.exists({ groupId: group._id, creatorId: jr.creatorId });
    if (!exists) {
      await CommunityGroupMemberModel.create({ groupId: group._id, creatorId: jr.creatorId, role: "member" });
      group.memberCount = (group.memberCount ?? 0) + 1;
      await group.save();
    }
    res.json(jr);
  }),
);

communityRouter.post(
  "/groups/:groupId/join-requests/:requestId/decline",
  validate({ params: joinRequestIdParams }),
  asyncHandler(async (req, res) => {
    const { groupId: groupPubId, requestId } = req.params as z.infer<typeof joinRequestIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const group = await CommunityGroupModel.findOne({ pub_id: groupPubId }).lean();
    if (!group || !group.ownerCreatorId.equals(me._id)) throw ApiError.notFound("Group not found");
    const jr = await CommunityGroupJoinRequestModel.findOne({ _id: requestId, groupId: group._id, status: "pending" });
    if (!jr) throw ApiError.notFound("Join request not found");
    jr.status = "declined";
    jr.reviewedAt = new Date();
    jr.reviewedByCreatorId = me._id;
    await jr.save();
    res.json(jr);
  }),
);

communityRouter.get(
  "/groups/:groupId/members",
  validate({ params: groupIdParams, query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const { groupId: groupPubId } = req.params as z.infer<typeof groupIdParams>;
    const q = req.query as unknown as { page: number; pageSize: number };
    const group = await CommunityGroupModel.findOne({ pub_id: groupPubId }).lean();
    if (!group) throw ApiError.notFound("Group not found");
    const filter = { groupId: group._id };
    const [rows, total] = await Promise.all([
      CommunityGroupMemberModel.find(filter)
        .sort({ createdAt: 1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      CommunityGroupMemberModel.countDocuments(filter),
    ]);
    const creatorIds = rows.map((r) => r.creatorId);
    const creators = creatorIds.length ? await CreatorModel.find({ _id: { $in: creatorIds } }).lean() : [];
    const byId = new Map(creators.map((c) => [String(c._id), c]));
    res.json({
      data: rows.map((r) => ({ membership: r, creator: byId.get(String(r.creatorId)) ?? null })),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

communityRouter.post(
  "/groups/:groupId/leave",
  validate({ params: groupIdParams }),
  asyncHandler(async (req, res) => {
    const { groupId: groupPubId } = req.params as z.infer<typeof groupIdParams>;
    const me = await requireCreatorForUser(req.authUserId!);
    const group = await requireGroupByPubId(groupPubId);
    if (group.ownerCreatorId.equals(me._id)) throw ApiError.businessRule("Group owner cannot leave; transfer or delete the group first");
    const removed = await CommunityGroupMemberModel.findOneAndDelete({ groupId: group._id, creatorId: me._id });
    if (!removed) throw ApiError.notFound("Not a member of this group");
    group.memberCount = Math.max(0, (group.memberCount ?? 1) - 1);
    await group.save();
    res.status(204).send();
  }),
);
