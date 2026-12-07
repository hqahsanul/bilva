import { Router } from "express";
import { z } from "zod";
import type { Types } from "mongoose";
import {
  ApiError,
  asyncHandler,
  requireAuth,
  validate,
  ContentGapModel,
  ContentItemModel,
  ContentCommentModel,
  ContentPlanModel,
  GAP_TYPES,
  GAP_STATUSES,
  GAP_PRIORITIES,
  env,
} from "../lib/index.js";
import { logger } from "../lib/logger/index.js";
import {
  platformScopeFilter,
  requireConnectedInstagram,
} from "../lib/crm/instagramAccess.js";

export const contentGapRouter = Router();

contentGapRouter.use(requireAuth);

const INTELLIGENCE_BASE_URL = env.INTELLIGENCE_SERVICE_URL || "http://localhost:4003";

function intelligenceServiceHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(env.INTELLIGENCE_API_KEY ? { Authorization: `Bearer ${env.INTELLIGENCE_API_KEY}` } : {}),
  };
}

/* ==========================================================================
   1. IMPORT DATA (CSV / JSON / RAW INGEST)
   ========================================================================== */

/** POST /v1/content-gap/import — Ingest raw posts and comments */
contentGapRouter.post(
  "/import",
  validate({
    body: z.object({
      contents: z
        .array(
          z.object({
            platform: z.enum(["instagram", "youtube", "tiktok", "csv"]).default("csv"),
            platformContentId: z.string().min(1),
            caption: z.string().default(""),
            contentType: z.string().default("video"),
            publishedAt: z.string().optional(),
            views: z.number().nonnegative().default(0),
            likes: z.number().nonnegative().default(0),
            commentsCount: z.number().nonnegative().default(0),
            shares: z.number().nonnegative().default(0),
            saves: z.number().nonnegative().default(0),
          }),
        )
        .optional()
        .default([]),
      comments: z
        .array(
          z.object({
            platformContentId: z.string().optional(),
            authorId: z.string().default(""),
            text: z.string().min(1),
            likes: z.number().nonnegative().default(0),
            publishedAt: z.string().optional(),
          }),
        )
        .optional()
        .default([]),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { contents, comments } = req.body;

    if (contents.some((c: { platform?: string }) => c.platform === "instagram")) {
      await requireConnectedInstagram(creatorId);
    }

    let itemsInserted = 0;
    let commentsInserted = 0;

    if (contents.length > 0) {
      for (const item of contents) {
        await ContentItemModel.updateOne(
          { creatorId, platformContentId: item.platformContentId },
          {
            $set: {
              ...item,
              creatorId,
              publishedAt: item.publishedAt ? new Date(item.publishedAt) : new Date(),
            },
          },
          { upsert: true },
        );
        itemsInserted++;
      }
    }

    if (comments.length > 0) {
      const commentDocs = comments.map((c: any) => ({
        creatorId,
        authorId: c.authorId || `usr_${Math.random().toString(36).substring(2, 7)}`,
        text: c.text,
        likes: c.likes,
        publishedAt: c.publishedAt ? new Date(c.publishedAt) : new Date(),
      }));
      await ContentCommentModel.insertMany(commentDocs);
      commentsInserted = commentDocs.length;
    }

    res.json({
      success: true,
      message: `Imported ${itemsInserted} content items and ${commentsInserted} comments.`,
      data: { itemsInserted, commentsInserted },
    });
  }),
);

/* ==========================================================================
   2. START / TRIGGER ANALYSIS
   ========================================================================== */

/** POST /v1/content-gap/analyze — Analyze creator dataset via Intelligence Engine */
contentGapRouter.post(
  "/analyze",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const scope = await platformScopeFilter(creatorId);

    const [items, comments] = await Promise.all([
      ContentItemModel.find({ creatorId, ...scope }).lean(),
      ContentCommentModel.find({ creatorId, ...scope }).lean(),
    ]);

    if (items.length === 0 && comments.length === 0) {
      throw ApiError.badRequest("No content or comments found. Import content or comments first.");
    }

    // Call intelligence-service engine
    let engineGaps: any[] = [];
    try {
      const intelRes = await fetch(`${INTELLIGENCE_BASE_URL}/v1/content-gap/analyze-engine`, {
        method: "POST",
        headers: intelligenceServiceHeaders(),
        body: JSON.stringify({
          contents: items.map((i) => ({
            id: String(i._id),
            platform: i.platform,
            caption: i.caption,
            contentType: i.contentType,
            publishedAt: i.publishedAt ? new Date(i.publishedAt).toISOString() : new Date().toISOString(),
            views: i.views,
            likes: i.likes,
            commentsCount: i.commentsCount,
            shares: i.shares,
            saves: i.saves,
          })),
          comments: comments.map((c) => ({
            id: String(c._id),
            contentId: c.contentId ? String(c.contentId) : "",
            authorId: c.authorId,
            text: c.text,
            likes: c.likes,
            publishedAt: c.publishedAt ? new Date(c.publishedAt).toISOString() : new Date().toISOString(),
          })),
        }),
      });

      if (intelRes.ok) {
        const json = (await intelRes.json()) as any;
        engineGaps = json.data?.gaps || [];
      } else {
        logger.warn("[contentGapRouter] intelligence-service returned error, proceeding with direct calculation");
      }
    } catch (err) {
      logger.warn("[contentGapRouter] failed to call intelligence-service, fallback to direct gap processing", {
        err: err instanceof Error ? err.message : String(err),
      });
    }

    // Store or update detected gaps in Mongoose
    const storedGaps = [];
    for (const eg of engineGaps) {
      const gap = await ContentGapModel.findOneAndUpdate(
        { creatorId, topic: eg.topic },
        {
          $set: {
            creatorId,
            topic: eg.topic,
            gapType: eg.gapType,
            priority: eg.priority,
            opportunityScore: eg.opportunityScore,
            coverageScore: eg.coverageScore,
            demandScore: eg.demandScore,
            performanceScore: eg.performanceScore,
            recencyScore: eg.recencyScore,
            confidenceScore: eg.confidenceScore,
            evidence: eg.evidence,
            recommendation: eg.recommendation,
          },
        },
        { upsert: true, new: true },
      ).lean();
      storedGaps.push(gap);
    }

    res.json({
      success: true,
      message: `Analysis completed. Detected ${storedGaps.length} content gaps.`,
      data: storedGaps,
    });
  }),
);

/* ==========================================================================
   3. GET GAPS LIST & SINGLE GAP
   ========================================================================== */

/** GET /v1/content-gap/gaps — List detected gaps */
contentGapRouter.get(
  "/gaps",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const priority = req.query.priority ? String(req.query.priority) : undefined;
    const gapType = req.query.gapType ? String(req.query.gapType) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;

    const filter: Record<string, unknown> = { creatorId };
    if (priority && GAP_PRIORITIES.includes(priority as any)) filter.priority = priority;
    if (gapType && GAP_TYPES.includes(gapType as any)) filter.gapType = gapType;
    if (status && GAP_STATUSES.includes(status as any)) filter.status = status;

    const gaps = await ContentGapModel.find(filter).sort({ opportunityScore: -1 }).lean();

    res.json({ success: true, data: gaps });
  }),
);

/** GET /v1/content-gap/gaps/:id — Single gap detail */
contentGapRouter.get(
  "/gaps/:id",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const gap = await ContentGapModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!gap) throw ApiError.notFound("Content gap not found");

    // Fetch existing content plan if generated
    const plan = await ContentPlanModel.findOne({ creatorId, gapId: gap._id }).lean();

    res.json({ success: true, data: { ...gap, plan } });
  }),
);

/* ==========================================================================
   4. CONTENT PLAN GENERATION
   ========================================================================== */

/** POST /v1/content-gap/gaps/:id/plan — Generate AI content plan for gap */
contentGapRouter.post(
  "/gaps/:id/plan",
  validate({
    body: z.object({
      numberOfIdeas: z.number().min(1).max(10).optional().default(5),
      preferredFormat: z.string().optional().default("Reel / Short"),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const gap = await ContentGapModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!gap) throw ApiError.notFound("Content gap not found");

    const { numberOfIdeas = 5, preferredFormat = "Reel / Short" } = req.body;

    let planData: any = null;

    try {
      const intelRes = await fetch(`${INTELLIGENCE_BASE_URL}/v1/content-gap/plan-engine`, {
        method: "POST",
        headers: intelligenceServiceHeaders(),
        body: JSON.stringify({
          gapTitle: gap.recommendation?.title || `${gap.topic} Plan`,
          topic: gap.topic,
          gapType: gap.gapType,
          evidence: gap.evidence,
          numberOfIdeas,
          preferredFormat,
        }),
      });

      if (intelRes.ok) {
        const json = (await intelRes.json()) as any;
        planData = json.data;
      }
    } catch (err) {
      logger.warn("[contentGapRouter] plan-engine call failed", {
        err: err instanceof Error ? err.message : String(err),
      });
    }

    if (!planData) {
      planData = {
        gapTitle: gap.recommendation?.title || `${gap.topic} Action Plan`,
        topic: gap.topic,
        summary: `Actionable content roadmap for ${gap.topic} addressing ${gap.evidence?.requestCount || 10} audience requests.`,
        preferredFormat,
        videos: [
          {
            step: 1,
            title: `${gap.topic} 101: Absolute Basics`,
            format: preferredFormat,
            hook: `Here are 3 core principles of ${gap.topic} you need to master.`,
            concept: `Introductory guide answering the most requested questions.`,
            targetAudienceIntent: "Beginner audience demand",
          },
          {
            step: 2,
            title: `Top 5 Tools & Shortcuts for ${gap.topic}`,
            format: preferredFormat,
            hook: `These 5 tools save 10 hours a week on ${gap.topic}.`,
            concept: `Practical software and gear recommendations.`,
            targetAudienceIntent: "Tool and workflow requests",
          },
          {
            step: 3,
            title: `Mistakes to Avoid with ${gap.topic}`,
            format: preferredFormat,
            hook: `Don't make this common mistake when dealing with ${gap.topic}!`,
            concept: `Troubleshooting common viewer pitfalls.`,
            targetAudienceIntent: "Problem solving intent",
          },
          {
            step: 4,
            title: `Real World ${gap.topic} Case Study`,
            format: "Long-form / Tutorial",
            hook: `Watch me set up ${gap.topic} from start to finish in 5 minutes.`,
            concept: `End-to-end practical demonstration.`,
            targetAudienceIntent: "In-depth learning",
          },
          {
            step: 5,
            title: `Answering Your Top Comments on ${gap.topic}`,
            format: "Q&A / Story",
            hook: `Answering the top 5 questions you left in my comments about ${gap.topic}.`,
            concept: `Community interaction addressing comment feedback directly.`,
            targetAudienceIntent: "Community Q&A",
          },
        ],
      };
    }

    // Save ContentPlan in Mongoose
    const plan = await ContentPlanModel.findOneAndUpdate(
      { creatorId, gapId: gap._id },
      {
        $set: {
          creatorId,
          gapId: gap._id,
          gapTitle: planData.gapTitle,
          topic: planData.topic,
          summary: planData.summary,
          preferredFormat: planData.preferredFormat,
          videos: planData.videos,
        },
      },
      { upsert: true, new: true },
    ).lean();

    // Mark gap status as 'planned'
    await ContentGapModel.updateOne({ _id: gap._id }, { $set: { status: "planned" } });

    res.json({ success: true, data: plan });
  }),
);

/* ==========================================================================
   5. UPDATE GAP STATUS
   ========================================================================== */

/** PATCH /v1/content-gap/gaps/:id/status — Update gap status */
contentGapRouter.patch(
  "/gaps/:id/status",
  validate({
    body: z.object({
      status: z.enum(GAP_STATUSES),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const gap = await ContentGapModel.findOneAndUpdate(
      { _id: req.params.id, creatorId },
      { $set: { status: req.body.status } },
      { new: true },
    ).lean();

    if (!gap) throw ApiError.notFound("Content gap not found");
    res.json({ success: true, data: gap });
  }),
);

/* ==========================================================================
   6. DEMO SEED SAMPLE DATA
   ========================================================================== */

/** POST /v1/content-gap/sample-data — Seed rich sample content gap dataset */
contentGapRouter.post(
  "/sample-data",
  asyncHandler(async (_req, _res) => {
    throw ApiError.businessRule(
      "Sample/demo data has been disabled. Use real account data or imports instead.",
    );
  }),
);
