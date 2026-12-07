import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  buildPaginationMeta,
  CampaignModel,
  CreatorModel,
  InvitationModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  ReviewModel,
  Topics,
  validate,
} from "../lib/index.js";

export const reviewsRouter = Router();

const listQuery = paginationQuerySchema;

const publishedVisible = () => ({ published: { $ne: false } } as const);

type LeanReview = Record<string, unknown> & { _id?: Types.ObjectId; pub_id?: string };

const serializeReview = (r: LeanReview) => {
  const { _id, pub_id, ...rest } = r;
  return { ...rest, id: pub_id ?? String(_id ?? "") };
};

async function recomputeCreatorRating(creatorId: Types.ObjectId, creatorPubId: string) {
  const stats = await ReviewModel.aggregate<{ avg: number; n: number }>([
    {
      $match: {
        subject: "creator",
        subjectId: creatorPubId,
        ...publishedVisible(),
      },
    },
    { $group: { _id: null, avg: { $avg: "$scoreOverall" }, n: { $sum: 1 } } },
  ]);
  const avg = stats[0]?.avg ?? 0;
  const n = stats[0]?.n ?? 0;
  await CreatorModel.updateOne({ _id: creatorId }, { $set: { rating: avg, reviewCount: n } });
}

reviewsRouter.post(
  "/",
  requireAuth,
  validate({
    body: z.object({
      subject: z.enum(["creator", "brand", "campaign"]),
      subjectId: z.string(),
      campaignId: z.string().optional(),
      scoreOverall: z.number().min(1).max(5),
      scores: z.array(z.object({ label: z.string(), value: z.number().min(1).max(5) })).default([]),
      quote: z.string().max(600).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      subject: "creator" | "brand" | "campaign";
      subjectId: string;
      campaignId?: string;
      scoreOverall: number;
      scores: { label: string; value: number }[];
      quote?: string;
    };
    const campaignId = body.campaignId?.trim() || undefined;

    if (campaignId) {
      const query = /^[a-f0-9]{24}$/i.test(campaignId)
        ? { $or: [{ pub_id: campaignId }, { _id: campaignId }] }
        : { pub_id: campaignId };
      const campaign = await CampaignModel.findOne(query).lean();
      if (!campaign) throw ApiError.badRequest("Campaign not found");
      if (campaign.status !== "completed") {
        throw ApiError.businessRule("Reviews open only after the campaign is marked completed");
      }

      if (req.user!.role === "brand" && body.subject === "creator") {
        const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
        if (!brand || !brand._id.equals(campaign.brandId)) throw ApiError.forbidden("Not your campaign");
        const creator = await CreatorModel.findOne({ pub_id: body.subjectId }).lean();
        if (!creator) throw ApiError.badRequest("Creator not found");
        const hired = await InvitationModel.findOne({
          campaignId: campaign._id,
          creatorId: creator._id,
          status: "hired",
        }).lean();
        if (!hired) throw ApiError.businessRule("You can only review hired creators on this campaign");
        const dup = await ReviewModel.findOne({
          fromUserId: req.authUserId!,
          subject: "creator",
          subjectId: body.subjectId,
          campaignId: campaign._id,
        }).lean();
        if (dup) throw ApiError.conflict("Review already submitted");
        const review = await ReviewModel.create({
          subject: "creator",
          subjectId: body.subjectId,
          campaignId: campaign._id,
          scoreOverall: body.scoreOverall,
          scores: body.scores ?? [],
          quote: body.quote,
          fromUserId: req.authUserId!,
          fromRole: "brand",
          published: false,
        });
        await publish(Topics.AuditEvent, {
          action: "review.created",
          targetType: body.subject,
          targetId: body.subjectId,
          actorUserId: req.user!.sub,
        });
        res.status(201).json(serializeReview(review.toObject() as LeanReview));
        return;
      }

      if (req.user!.role === "creator" && body.subject === "brand") {
        const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
        if (!creator) throw ApiError.notFound("Creator profile not found");
        const brand = await BrandModel.findById(campaign.brandId).select("pub_id").lean();
        if (!brand || (body.subjectId !== brand.pub_id && body.subjectId !== String(brand._id))) {
          throw ApiError.badRequest("subjectId must be the campaign brand profile id");
        }
        const brandPubId = brand.pub_id;
        const hired = await InvitationModel.findOne({
          campaignId: campaign._id,
          creatorId: creator._id,
          status: "hired",
        }).lean();
        if (!hired) throw ApiError.forbidden("Not hired on this campaign");
        const pendingBrand = await ReviewModel.findOne({
          campaignId: campaign._id,
          fromRole: "brand",
          subject: "creator",
          subjectId: creator.pub_id,
          published: false,
        }).lean();
        if (!pendingBrand) {
          throw ApiError.businessRule(
            "The brand leaves the first review after completion; you can respond once that is submitted.",
          );
        }
        const dupCreator = await ReviewModel.findOne({
          fromUserId: req.authUserId!,
          subject: "brand",
          subjectId: brandPubId,
          campaignId: campaign._id,
        }).lean();
        if (dupCreator) throw ApiError.conflict("Review already submitted");

        const creatorRev = await ReviewModel.create({
          subject: "brand",
          subjectId: brandPubId,
          campaignId: campaign._id,
          scoreOverall: body.scoreOverall,
          scores: body.scores ?? [],
          quote: body.quote,
          fromUserId: req.authUserId!,
          fromRole: "creator",
          published: true,
        });
        await ReviewModel.updateOne({ _id: pendingBrand._id }, { $set: { published: true } });
        await recomputeCreatorRating(creator._id, creator.pub_id);
        await publish(Topics.AuditEvent, {
          action: "review.created",
          targetType: body.subject,
          targetId: brandPubId,
          actorUserId: req.user!.sub,
        });
        res.status(201).json(serializeReview(creatorRev.toObject() as LeanReview));
        return;
      }

      throw ApiError.badRequest(
        "With campaignId, only brand→creator (first) or creator→brand (response) reviews are supported.",
      );
    }

    try {
      const review = await ReviewModel.create({
        ...body,
        fromUserId: req.authUserId!,
        fromRole: req.user!.role,
        published: true,
      });
      if (body.subject === "creator") {
        const creator = await CreatorModel.findOne({ pub_id: body.subjectId }).select("_id pub_id").lean();
        if (creator) await recomputeCreatorRating(creator._id, creator.pub_id);
      }
      await publish(Topics.AuditEvent, {
        action: "review.created",
        targetType: body.subject,
        targetId: body.subjectId,
        actorUserId: req.user!.sub,
      });
      res.status(201).json(serializeReview(review.toObject() as LeanReview));
    } catch (err: unknown) {
      const e = err as { code?: number };
      if (e.code === 11000) throw ApiError.conflict("Review already submitted");
      throw err;
    }
  }),
);

const buildList =
  (subject: "creator" | "brand" | "campaign") =>
  asyncHandler(async (req: import("express").Request, res: import("express").Response) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const filter = { subject, subjectId: req.params.id, ...publishedVisible() };
    const [data, total] = await Promise.all([
      ReviewModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      ReviewModel.countDocuments(filter),
    ]);
    const summary = await ReviewModel.aggregate<{ avg: number; n: number }>([
      { $match: filter },
      { $group: { _id: null, avg: { $avg: "$scoreOverall" }, n: { $sum: 1 } } },
    ]);
    res.json({
      summary: { score: summary[0]?.avg ?? 0, count: summary[0]?.n ?? 0 },
      data: data.map((d) => serializeReview(d as LeanReview)),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  });

const listCampaignReviews = asyncHandler(async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listQuery>;
  const id = req.params.id;
  const query = /^[a-f0-9]{24}$/i.test(id)
    ? { $or: [{ pub_id: id }, { _id: id }] }
    : { pub_id: id };
  const campaign = await CampaignModel.findOne(query).lean();
  if (!campaign) throw ApiError.notFound("Campaign not found");

  const filter = {
    $and: [
      publishedVisible(),
      {
        $or: [{ campaignId: campaign._id }, { subject: "campaign", subjectId: campaign.pub_id }],
      },
    ],
  };
  const [data, total] = await Promise.all([
    ReviewModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((q.page - 1) * q.pageSize)
      .limit(q.pageSize)
      .lean(),
    ReviewModel.countDocuments(filter),
  ]);
  const summary = await ReviewModel.aggregate<{ avg: number; n: number }>([
    { $match: filter },
    { $group: { _id: null, avg: { $avg: "$scoreOverall" }, n: { $sum: 1 } } },
  ]);
  res.json({
    summary: { score: summary[0]?.avg ?? 0, count: summary[0]?.n ?? 0 },
    data: data.map((d) => serializeReview(d as LeanReview)),
    meta: buildPaginationMeta(q.page, q.pageSize, total),
  });
});

reviewsRouter.get(
  "/campaigns/:id/exchange",
  requireAuth,
  asyncHandler(async (req, res) => {
    const campaignId = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(campaignId)
      ? { $or: [{ pub_id: campaignId }, { _id: campaignId }] }
      : { pub_id: campaignId };
    const campaign = await CampaignModel.findOne(query).lean();
    if (!campaign) throw ApiError.notFound("Campaign not found");

    const campaignCompleted = campaign.status === "completed";
    const hiredRows = await InvitationModel.find({ campaignId: campaign._id, status: "hired" }).lean();
    const creatorIds = hiredRows.map((h) => h.creatorId);
    const creators = await CreatorModel.find({ _id: { $in: creatorIds } })
      .select("_id pub_id name handle")
      .lean();
    const creatorMap = new Map(creators.map((c) => [String(c._id), c]));

    const hiredCreators = hiredRows.map((h) => {
      const c = creatorMap.get(String(h.creatorId));
      return {
        id: c?.pub_id ?? String(h.creatorId),
        name: c?.name ?? "Creator",
        handle: c?.handle ?? "",
      };
    });

    const myPendingBrandReviews: ReturnType<typeof serializeReview>[] = [];
    let brandMayReviewCreatorIds: string[] = [];
    let creatorMayReciprocate = false;

    if (req.user!.role === "brand") {
      const brand = await BrandModel.findOne({ userId: req.authUserId! }).lean();
      if (brand && brand._id.equals(campaign.brandId)) {
        const existingBrandToCreator = await ReviewModel.find({
          campaignId: campaign._id,
          fromUserId: req.authUserId!,
          subject: "creator",
          fromRole: "brand",
        })
          .select("subjectId")
          .lean();
        const alreadyReviewedCreatorIds = new Set(existingBrandToCreator.map((r) => r.subjectId));
        brandMayReviewCreatorIds = hiredCreators
          .map((h) => h.id)
          .filter((creatorPubId) => !alreadyReviewedCreatorIds.has(creatorPubId));

        const pendingDocs = await ReviewModel.find({
          campaignId: campaign._id,
          fromUserId: req.authUserId!,
          fromRole: "brand",
          subject: "creator",
          published: false,
        }).lean();
        for (const p of pendingDocs) {
          myPendingBrandReviews.push(serializeReview(p as LeanReview));
        }
      }
    }

    if (req.user!.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId! }).lean();
      if (creator) {
        const hired = hiredRows.some((h) => h.creatorId.equals(creator._id));
        if (hired && campaignCompleted) {
          const brand = await BrandModel.findById(campaign.brandId).select("pub_id").lean();
          const pendingBrand = await ReviewModel.findOne({
            campaignId: campaign._id,
            fromRole: "brand",
            subject: "creator",
            subjectId: creator.pub_id,
            published: false,
          }).lean();
          const alreadyCreator = await ReviewModel.findOne({
            campaignId: campaign._id,
            fromUserId: req.authUserId!,
            fromRole: "creator",
            subject: "brand",
            subjectId: brand?.pub_id,
          }).lean();
          creatorMayReciprocate = !!pendingBrand && !alreadyCreator;
        }
      }
    }

    res.json({
      campaignCompleted,
      hiredCreators,
      myPendingBrandReviews,
      brandMayReviewCreatorIds,
      creatorMayReciprocate,
    });
  }),
);

reviewsRouter.get("/campaigns/:id", validate({ query: listQuery }), listCampaignReviews);

reviewsRouter.get("/creators/:id", validate({ query: listQuery }), buildList("creator"));
reviewsRouter.get("/brands/:id", validate({ query: listQuery }), buildList("brand"));
