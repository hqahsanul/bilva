import { Router } from "express";
import { z } from "zod";
import type { Types } from "mongoose";
import {
  ApiError,
  asyncHandler,
  requireAuth,
  validate,
  ContentCommentModel,
  ContentItemModel,
  CommentClusterModel,
  CommentInsightModel,
  CommentAlertModel,
  AudienceIntentModel,
  AudienceIntentMetricsModel,
  COMMENT_PRIORITIES,
  INSIGHT_TYPES,
} from "../lib/index.js";
import { logger } from "../lib/logger/index.js";
import {
  runCommentIntelligencePipeline,
  buildSummaryInput,
  generateAiSummary,
  type NormalizedCommentInput,
} from "../lib/commentIntelligence/engine.js";
import {
  buildAudienceIntentOverview,
} from "../lib/audienceIntent/engine.js";
import {
  generateIdeasForIntent,
  getCollaborationFinderPrefill,
  getFaqOpportunities,
  getIntentEvidence,
  getIntentMetricsHistory,
  getWeeklyDigest,
  mapAudienceIntentDoc,
  persistAudienceIntents,
  persistIntentAlerts,
  pushIntentToContentGap,
  pushIntentToCrmOpportunity,
  updateIntentActionStatus,
} from "../lib/audienceIntent/service.js";
import {
  hasConnectedInstagram,
  platformScopeFilter,
  requireConnectedInstagram,
} from "../lib/crm/instagramAccess.js";

export const commentIntelligenceRouter = Router();

commentIntelligenceRouter.use(requireAuth);

const ANALYSIS_MODEL = "bilwa-comment-intelligence";
const ANALYSIS_VERSION = "1.0";

function toNormalizedComments(comments: Array<Record<string, any>>): NormalizedCommentInput[] {
  return comments.map((c) => ({
    id: String(c._id),
    platform: (c.platform || "csv") as NormalizedCommentInput["platform"],
    platformCommentId: c.platformCommentId || "",
    contentId: c.contentId ? String(c.contentId) : "",
    authorId: c.authorId || "",
    text: c.text || c.originalText || "",
    likes: c.likes || 0,
    replyCount: c.replyCount || 0,
    publishedAt: c.publishedAt ? new Date(c.publishedAt).toISOString() : new Date().toISOString(),
    parentCommentId: c.parentCommentId ?? null,
  }));
}

/* ==========================================================================
   INTERNAL HELPERS
   ========================================================================== */

function mapClusterTypeToInsightType(clusterType: string): (typeof INSIGHT_TYPES)[number] | null {
  switch (clusterType) {
    case "content_request":
      return "content_request";
    case "question":
      return "question";
    case "complaint":
      return "complaint";
    case "purchase_intent":
      return "purchase_intent";
    case "brand_mention":
      return "brand_opportunity";
    case "collaboration":
      return "collaboration_request";
    default:
      return null;
  }
}

export async function runAnalysisForCreator(creatorId: Types.ObjectId | string) {
  const scope = await platformScopeFilter(creatorId);
  const comments = await ContentCommentModel.find({ creatorId, ...scope }).lean();

  if (comments.length === 0) {
    throw ApiError.badRequest("No comments found. Import comments first.");
  }

  let engineResult: ReturnType<typeof runCommentIntelligencePipeline>;
  try {
    engineResult = runCommentIntelligencePipeline(toNormalizedComments(comments));
  } catch (err) {
    logger.error("[commentIntelligence] local analyze failed", {
      err: err instanceof Error ? err.message : String(err),
    });
    throw ApiError.internal("Comment intelligence analysis failed.");
  }

  const { classified = [], clusters = [], overview } = engineResult;

  // Persist classification on each comment
  await Promise.all(
    classified.map((c: any) =>
      ContentCommentModel.updateOne(
        { _id: c.id, creatorId },
        {
          $set: {
            normalizedText: c.normalizedText,
            language: c.language,
            isSpam: c.isSpam,
            sentiment: c.sentiment,
            intent: c.intent,
            intents: c.intents,
            topic: c.topics?.[0] || "",
            topics: c.topics || [],
            entities: c.entities || [],
            priority: c.priority,
            priorityReasons: c.priorityReasons || [],
            processedAt: new Date(),
            analysisModel: ANALYSIS_MODEL,
            analysisVersion: ANALYSIS_VERSION,
            analysisConfidence: c.confidence,
          },
        },
      ),
    ),
  );

  // Replace clusters for creator
  await CommentClusterModel.deleteMany({ creatorId });
  if (clusters.length > 0) {
    await CommentClusterModel.insertMany(
      clusters.map((cl: any) => ({
        creatorId,
        clusterType: cl.clusterType,
        name: cl.name,
        description: cl.description,
        topic: cl.topic,
        commentCount: cl.commentCount,
        uniqueUserCount: cl.uniqueUserCount,
        affectedPostsCount: cl.affectedPostsCount,
        growthRate: cl.growthRate,
        intelligenceScore: cl.intelligenceScore,
        priority: cl.priority,
        confidence: cl.confidence,
        representativeComments: cl.representativeComments || [],
        commentIds: (cl.commentIds || []).map((id: string) => id),
        scores: cl.scores || {},
      })),
    );
  }

  // Generate insights from clusters
  await CommentInsightModel.deleteMany({ creatorId, type: { $ne: "weekly_summary" } });
  const insights = clusters
    .slice(0, 10)
    .map((cl: any) => {
      const type = mapClusterTypeToInsightType(cl.clusterType);
      if (!type) return null;
      return {
        creatorId,
        type,
        title: cl.name,
        summary: cl.description,
        score: cl.intelligenceScore,
        evidenceCount: cl.commentCount,
        meta: { growthRate: cl.growthRate, uniqueUsers: cl.uniqueUserCount, clusterType: cl.clusterType },
      };
    })
    .filter(Boolean);
  if (insights.length > 0) await CommentInsightModel.insertMany(insights);

  // Evaluate alerts
  await evaluateAlerts(creatorId, overview, clusters);

  const audienceIntentOverview = await persistAudienceIntents(creatorId);
  await persistIntentAlerts(creatorId);

  return { overview, clusters, classifiedCount: classified.length, audienceIntentOverview };
}

async function evaluateAlerts(creatorId: Types.ObjectId | string, overview: any, clusters: any[]) {
  const alerts: Array<{
    type: string;
    title: string;
    message: string;
    threshold: number;
    actualValue: number;
    meta?: Record<string, unknown>;
  }> = [];

  if (overview?.sentiment?.negativePct >= 20) {
    alerts.push({
      type: "negative_spike",
      title: "Potential reputation issue",
      message: `Negative sentiment at ${overview.sentiment.negativePct}% across recent comments.`,
      threshold: 15,
      actualValue: overview.sentiment.negativePct,
    });
  }

  const requestClusters = clusters.filter((c: any) => c.clusterType === "content_request");
  for (const cl of requestClusters.slice(0, 2)) {
    if (cl.growthRate >= 40) {
      alerts.push({
        type: "request_spike",
        title: "Audience demand increasing",
        message: `"${cl.name}" requests grew ${cl.growthRate}% week-over-week.`,
        threshold: 40,
        actualValue: cl.growthRate,
        meta: { topic: cl.topic, count: cl.commentCount },
      });
    }
  }

  if (overview?.intentCounts?.purchaseIntent >= 10) {
    alerts.push({
      type: "purchase_intent",
      title: "Potential monetization opportunity",
      message: `${overview.intentCounts.purchaseIntent} product/link requests detected.`,
      threshold: 10,
      actualValue: overview.intentCounts.purchaseIntent,
    });
  }

  const brandClusters = clusters.filter((c: any) => c.clusterType === "brand_mention");
  for (const cl of brandClusters.slice(0, 2)) {
    if (cl.commentCount >= 5) {
      alerts.push({
        type: "brand_opportunity",
        title: "Potential brand opportunity",
        message: `${cl.name}: ${cl.commentCount} audience mentions.`,
        threshold: 5,
        actualValue: cl.commentCount,
        meta: { brand: cl.name },
      });
    }
  }

  const complaintClusters = clusters.filter((c: any) => c.clusterType === "complaint");
  for (const cl of complaintClusters.slice(0, 1)) {
    if (cl.growthRate >= 50) {
      alerts.push({
        type: "complaint_spike",
        title: "Potential audience issue detected",
        message: `"${cl.name}" complaints grew ${cl.growthRate}%.`,
        threshold: 50,
        actualValue: cl.growthRate,
        meta: { topic: cl.topic },
      });
    }
  }

  const collabClusters = clusters.filter((c: any) => c.clusterType === "collaboration");
  for (const cl of collabClusters.slice(0, 2)) {
    if (cl.commentCount >= 3 || cl.growthRate >= 30) {
      alerts.push({
        type: "collaboration_spike",
        title: "Collaboration interest detected",
        message: `${cl.commentCount} collaboration signals for "${cl.name}".`,
        threshold: 3,
        actualValue: cl.commentCount,
        meta: { topic: cl.topic },
      });
    }
  }

  // Debounce: only create if no open alert of same type in last 24h
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  for (const alert of alerts) {
    const existing = await CommentAlertModel.findOne({
      creatorId,
      type: alert.type,
      status: "open",
      triggeredAt: { $gte: dayAgo },
    });
    if (!existing) {
      await CommentAlertModel.create({ creatorId, ...alert, status: "open" });
    }
  }
}

function mapClusterToRequest(cl: any) {
  return {
    id: cl._id,
    pub_id: cl.pub_id,
    request: cl.name,
    topic: cl.topic,
    mentions: cl.commentCount,
    users: cl.uniqueUserCount,
    growth: cl.growthRate,
    priority: cl.priority,
    intelligenceScore: cl.intelligenceScore,
    affectedPosts: cl.affectedPostsCount,
    representativeComments: cl.representativeComments || [],
    scores: cl.scores,
  };
}

function mapCommentPreview(c: Record<string, any>) {
  return {
    id: c._id,
    pub_id: c.pub_id,
    text: c.text,
    authorId: c.authorId || "",
    platform: c.platform || "csv",
    likes: c.likes || 0,
    replyCount: c.replyCount || 0,
    intent: c.intent || "general",
    sentiment: c.sentiment,
    topic: c.topic || "",
    publishedAt: c.publishedAt,
  };
}

async function getEvidenceComments(creatorId: Types.ObjectId | string) {
  const scope = await platformScopeFilter(creatorId);
  return ContentCommentModel.find({
    creatorId,
    ...scope,
    isSpam: false,
    processedAt: { $ne: null },
  })
    .sort({ likes: -1, publishedAt: -1 })
    .limit(5)
    .lean();
}

/* ==========================================================================
   IMPORT / SYNC / ANALYZE
   ========================================================================== */

/** POST /v1/comment-intelligence/import */
commentIntelligenceRouter.post(
  "/import",
  validate({
    body: z.object({
      platform: z.enum(["instagram", "youtube", "tiktok", "csv"]).default("csv"),
      comments: z
        .array(
          z.object({
            platformCommentId: z.string().optional(),
            contentId: z.string().optional(),
            platformContentId: z.string().optional(),
            authorId: z.string().default(""),
            text: z.string().min(1),
            likes: z.number().nonnegative().default(0),
            replyCount: z.number().nonnegative().default(0),
            publishedAt: z.string().optional(),
            parentCommentId: z.string().optional().nullable(),
          }),
        )
        .min(1),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { platform, comments } = req.body;

    if (platform === "instagram") {
      await requireConnectedInstagram(creatorId);
    }

    let inserted = 0;
    for (const c of comments) {
      let contentId = null;
      if (c.platformContentId) {
        const item = await ContentItemModel.findOne({
          creatorId,
          platformContentId: c.platformContentId,
        }).lean();
        if (item) contentId = item._id;
      }

      const platformCommentId =
        c.platformCommentId ||
        `${platform}_${Math.random().toString(36).substring(2, 10)}_${Date.now()}`;

      await ContentCommentModel.updateOne(
        { creatorId, platform, platformCommentId },
        {
          $set: {
            creatorId,
            platform,
            platformCommentId,
            contentId,
            authorId: c.authorId || `usr_${Math.random().toString(36).substring(2, 7)}`,
            originalText: c.text,
            text: c.text,
            likes: c.likes,
            replyCount: c.replyCount,
            parentCommentId: c.parentCommentId ?? null,
            publishedAt: c.publishedAt ? new Date(c.publishedAt) : new Date(),
          },
        },
        { upsert: true },
      );
      inserted++;
    }

    res.json({
      success: true,
      message: `Imported ${inserted} comments.`,
      data: { commentsInserted: inserted },
    });
  }),
);

/** POST /v1/comments/sync — alias per spec */
commentIntelligenceRouter.post(
  "/sync",
  validate({
    body: z.object({
      platform: z.enum(["instagram", "youtube", "tiktok", "csv"]).default("csv"),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { platform } = req.body;

    if (platform === "instagram") {
      await requireConnectedInstagram(creatorId);
      throw ApiError.businessRule(
        "Instagram comment sync from Meta is not enabled yet. Connect Instagram, then import or wait for sync.",
      );
    }

    // MVP: trigger re-analysis of existing comments for platform
    const count = await ContentCommentModel.countDocuments({ creatorId, platform });
    if (count === 0) {
      throw ApiError.badRequest(`No ${platform} comments synced yet. Import comments first.`);
    }

    res.json({
      success: true,
      data: {
        job_id: `sync_${creatorId}_${Date.now()}`,
        status: "queued",
        message: `${count} ${platform} comments ready for analysis. Run analyze to process.`,
      },
    });
  }),
);

/** POST /v1/comment-intelligence/analyze */
commentIntelligenceRouter.post(
  "/analyze",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const result = await runAnalysisForCreator(creatorId);
    res.json({ success: true, data: result });
  }),
);

/** POST /v1/comment-intelligence/sample-data */
commentIntelligenceRouter.post(
  "/sample-data",
  asyncHandler(async (_req, _res) => {
    throw ApiError.businessRule(
      "Sample/demo data has been disabled. Use real account data or imports instead.",
    );
  }),
);

/* ==========================================================================
   READ ENDPOINTS
   ========================================================================== */

/** GET /v1/comment-intelligence/overview */
commentIntelligenceRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const scope = await platformScopeFilter(creatorId);
    const igConnected = await hasConnectedInstagram(creatorId);
    const baseMatch = { creatorId, ...scope };

    const [totalComments, analyzed, spamCount, sentimentAgg, intentAgg, highPriority, lastProcessed] =
      await Promise.all([
        ContentCommentModel.countDocuments(baseMatch),
        ContentCommentModel.countDocuments({ ...baseMatch, processedAt: { $ne: null }, isSpam: false }),
        ContentCommentModel.countDocuments({ ...baseMatch, isSpam: true }),
        ContentCommentModel.aggregate([
          { $match: { ...baseMatch, isSpam: false } },
          { $group: { _id: "$sentiment", count: { $sum: 1 } } },
        ]),
        ContentCommentModel.aggregate([
          { $match: { ...baseMatch, isSpam: false } },
          { $group: { _id: "$intent", count: { $sum: 1 } } },
        ]),
        ContentCommentModel.countDocuments({ ...baseMatch, priority: "high", isSpam: false }),
        ContentCommentModel.findOne({ ...baseMatch, processedAt: { $ne: null } })
          .sort({ processedAt: -1 })
          .select("processedAt")
          .lean(),
      ]);
    const evidenceComments = await getEvidenceComments(creatorId);

    const sentimentMap = Object.fromEntries(sentimentAgg.map((s: any) => [s._id, s.count]));
    const intentMap = Object.fromEntries(intentAgg.map((i: any) => [i._id, i.count]));
    const base = analyzed || totalComments || 1;

    const topTopics = await ContentCommentModel.aggregate([
      { $match: { ...baseMatch, isSpam: false, topic: { $ne: "" } } },
      { $group: { _id: "$topic", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]);

    const [openAlerts, audienceIntentCount, topAudienceIntent] = await Promise.all([
      CommentAlertModel.countDocuments({ creatorId, status: "open" }),
      AudienceIntentModel.countDocuments({ creatorId }),
      AudienceIntentModel.findOne({ creatorId }).sort({ priorityScore: -1 }).lean(),
    ]);

    res.json({
      success: true,
      data: {
        totalComments,
        analyzedComments: analyzed,
        spamFiltered: spamCount,
        instagramConnected: igConnected,
        sentiment: {
          positive: sentimentMap.positive || 0,
          neutral: sentimentMap.neutral || 0,
          negative: sentimentMap.negative || 0,
          mixed: sentimentMap.mixed || 0,
          positivePct: Math.round(((sentimentMap.positive || 0) / base) * 100),
          neutralPct: Math.round(((sentimentMap.neutral || 0) / base) * 100),
          negativePct: Math.round(((sentimentMap.negative || 0) / base) * 100),
        },
        intentCounts: {
          questions: intentMap.question || 0,
          contentRequests: intentMap.content_request || 0,
          complaints: intentMap.complaint || 0,
          purchaseIntent: intentMap.purchase_intent || 0,
          praise: intentMap.praise || 0,
          collaborationRequests: intentMap.collaboration_request || 0,
        },
        highPriorityCount: highPriority,
        openAlerts,
        audienceIntentCount,
        topAudienceIntent: topAudienceIntent ? mapAudienceIntentDoc(topAudienceIntent) : null,
        topTopics: topTopics.map((t: any) => ({ topic: t._id, count: t.count })),
        lastAnalyzedAt: lastProcessed?.processedAt ?? null,
        evidenceComments: evidenceComments.map(mapCommentPreview),
      },
    });
  }),
);

/** GET /v1/comment-intelligence/audience-intents/overview */
commentIntelligenceRouter.get(
  "/audience-intents/overview",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const intents = await AudienceIntentModel.find({ creatorId }).sort({ priorityScore: -1 }).lean();
    const mapped = intents.map(mapAudienceIntentDoc);
    res.json({ success: true, data: buildAudienceIntentOverview(mapped as any) });
  }),
);

/** GET /v1/comment-intelligence/audience-intents */
commentIntelligenceRouter.get(
  "/audience-intents",
  validate({
    query: z.object({
      category: z.enum(["content_demand", "commercial_intent", "problem_risk", "relationship"]).optional(),
      lifecycleStatus: z.enum(["NEW", "EMERGING", "RISING", "MATURE", "DECLINING", "ARCHIVED"]).optional(),
      includeArchived: z.coerce.boolean().optional(),
      minScore: z.coerce.number().min(0).max(100).optional(),
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { category, lifecycleStatus, includeArchived, minScore, page, limit } = req.query as any;

    const filter: Record<string, unknown> = { creatorId };
    if (category) filter.category = category;
    if (lifecycleStatus) filter.lifecycleStatus = lifecycleStatus;
    else if (!includeArchived) filter.lifecycleStatus = { $ne: "ARCHIVED" };
    if (minScore != null) filter.priorityScore = { $gte: minScore };

    const [items, total] = await Promise.all([
      AudienceIntentModel.find(filter)
        .sort({ priorityScore: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AudienceIntentModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items.map(mapAudienceIntentDoc),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  }),
);

/** GET /v1/comment-intelligence/audience-intents/digest/weekly */
commentIntelligenceRouter.get(
  "/audience-intents/digest/weekly",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const digest = await getWeeklyDigest(creatorId);
    res.json({ success: true, data: digest });
  }),
);

/** GET /v1/comment-intelligence/audience-intents/faq-opportunities */
commentIntelligenceRouter.get(
  "/audience-intents/faq-opportunities",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await getFaqOpportunities(creatorId);
    res.json({ success: true, data });
  }),
);

/** GET /v1/comment-intelligence/audience-intents/:id */
commentIntelligenceRouter.get(
  "/audience-intents/:id",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const id = req.params.id;
    const intent = await AudienceIntentModel.findOne({
      creatorId,
      $or: [{ _id: id }, { pub_id: id }],
    }).lean();
    if (!intent) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data: mapAudienceIntentDoc(intent) });
  }),
);

/** GET /v1/comment-intelligence/audience-intents/:id/evidence */
commentIntelligenceRouter.get(
  "/audience-intents/:id/evidence",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await getIntentEvidence(creatorId, req.params.id);
    if (!data) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data });
  }),
);

/** GET /v1/comment-intelligence/audience-intents/:id/metrics */
commentIntelligenceRouter.get(
  "/audience-intents/:id/metrics",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await getIntentMetricsHistory(creatorId, req.params.id);
    if (!data) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data });
  }),
);

/** POST /v1/comment-intelligence/audience-intents/:id/ideas */
commentIntelligenceRouter.post(
  "/audience-intents/:id/ideas",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await generateIdeasForIntent(creatorId, req.params.id);
    if (!data) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data });
  }),
);

/** POST /v1/comment-intelligence/audience-intents/:id/integrations/content-gap */
commentIntelligenceRouter.post(
  "/audience-intents/:id/integrations/content-gap",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const result = await pushIntentToContentGap(creatorId, req.params.id);
    if (!result) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data: result });
  }),
);

/** POST /v1/comment-intelligence/audience-intents/:id/integrations/crm-opportunity */
commentIntelligenceRouter.post(
  "/audience-intents/:id/integrations/crm-opportunity",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const result = await pushIntentToCrmOpportunity(creatorId, req.params.id);
    if (!result) throw ApiError.notFound("Audience intent not found");
    if ("error" in result && result.error === "not_commercial") {
      throw ApiError.badRequest("CRM opportunities can only be created from commercial audience intents.");
    }
    res.json({ success: true, data: result });
  }),
);

/** GET /v1/comment-intelligence/audience-intents/:id/integrations/collaboration-finder */
commentIntelligenceRouter.get(
  "/audience-intents/:id/integrations/collaboration-finder",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const intent = await AudienceIntentModel.findOne({
      creatorId,
      $or: [{ _id: req.params.id }, { pub_id: req.params.id }],
    }).lean();
    if (!intent) throw ApiError.notFound("Audience intent not found");
    res.json({
      success: true,
      data: getCollaborationFinderPrefill(mapAudienceIntentDoc(intent)),
    });
  }),
);

/** GET /v1/comment-intelligence/actions */
commentIntelligenceRouter.get(
  "/actions",
  validate({
    query: z.object({
      status: z.enum(["open", "useful", "not_useful", "already_covered", "acted_on", "dismissed"]).optional(),
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().min(1).max(100).default(50),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { status, page, limit } = req.query as any;

    const intents = await AudienceIntentModel.find({ creatorId }).sort({ priorityScore: -1 }).lean();
    const actions = intents.flatMap((intent) =>
      (intent.actions || [])
        .filter((action) => !status || action.status === status)
        .map((action, index) => ({
          intentId: intent._id,
          intentPubId: intent.pub_id,
          intentName: intent.displayName,
          intentTopic: intent.topic,
          evidenceComments: intent.representativeEvidence || [],
          actionIndex: index,
          ...action,
        })),
    );

    const start = (page - 1) * limit;
    res.json({
      success: true,
      data: actions.slice(start, start + limit),
      pagination: { page, limit, total: actions.length, pages: Math.ceil(actions.length / limit) },
    });
  }),
);

/** PATCH /v1/comment-intelligence/actions/:intentPubId/status */
commentIntelligenceRouter.patch(
  "/actions/:intentPubId/status",
  validate({
    body: z.object({
      actionType: z.enum([
        "create_content",
        "create_faq",
        "monetization",
        "quality_action",
        "collaboration_finder",
        "brand_opportunity",
      ]),
      status: z.enum(["open", "useful", "not_useful", "already_covered", "acted_on", "dismissed"]),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { actionType, status } = req.body;

    const intent = await AudienceIntentModel.findOne({ creatorId, pub_id: req.params.intentPubId });
    if (!intent) throw ApiError.notFound("Audience intent not found");

    const updated = await updateIntentActionStatus(
      creatorId,
      req.params.intentPubId,
      actionType,
      status,
    );
    if (!updated) throw ApiError.notFound("Action not found");

    res.json({ success: true, data: updated });
  }),
);

/** GET /v1/comment-intelligence/collaboration-requests */
commentIntelligenceRouter.get(
  "/collaboration-requests",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const [clusters, intents] = await Promise.all([
      CommentClusterModel.find({ creatorId, clusterType: "collaboration" })
        .sort({ commentCount: -1 })
        .lean(),
      AudienceIntentModel.find({ creatorId, category: "relationship" }).sort({ priorityScore: -1 }).lean(),
    ]);

    res.json({
      success: true,
      data: {
        clusters: clusters.map((cl) => ({
          id: cl._id,
          name: cl.name,
          topic: cl.topic,
          mentions: cl.commentCount,
          users: cl.uniqueUserCount,
          growth: cl.growthRate,
          representativeComments: cl.representativeComments || [],
        })),
        intents: intents.map(mapAudienceIntentDoc),
      },
    });
  }),
);

/** GET /v1/comment-intelligence/brand-mentions */
commentIntelligenceRouter.get(
  "/brand-mentions",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const [clusters, intents] = await Promise.all([
      CommentClusterModel.find({ creatorId, clusterType: "brand_mention" })
        .sort({ commentCount: -1 })
        .lean(),
      AudienceIntentModel.find({ creatorId, category: "commercial_intent" })
        .sort({ businessValueScore: -1 })
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        clusters: clusters.map((cl) => ({
          id: cl._id,
          brand: cl.name,
          topic: cl.topic,
          mentions: cl.commentCount,
          users: cl.uniqueUserCount,
          growth: cl.growthRate,
          representativeComments: cl.representativeComments || [],
        })),
        intents: intents
          .filter((i) => i.actions?.some((a) => a.actionType === "brand_opportunity"))
          .map(mapAudienceIntentDoc),
      },
    });
  }),
);

/** GET /v1/comment-intelligence/requests */
commentIntelligenceRouter.get(
  "/requests",
  validate({
    query: z.object({
      priority: z.enum(["high", "medium", "low"]).optional(),
      topic: z.string().optional(),
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { priority, topic, page, limit } = req.query as any;

    const filter: Record<string, unknown> = { creatorId, clusterType: "content_request" };
    if (priority) filter.priority = priority;
    if (topic) filter.topic = new RegExp(topic, "i");

    const [items, total] = await Promise.all([
      CommentClusterModel.find(filter)
        .sort({ intelligenceScore: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      CommentClusterModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items.map(mapClusterToRequest),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  }),
);

/** GET /v1/comment-intelligence/questions */
commentIntelligenceRouter.get(
  "/questions",
  validate({
    query: z.object({
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { page, limit } = req.query as any;

    const filter = { creatorId, clusterType: "question" };
    const [items, total] = await Promise.all([
      CommentClusterModel.find(filter)
        .sort({ commentCount: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      CommentClusterModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items.map((cl) => ({
        id: cl._id,
        question: cl.name,
        topic: cl.topic,
        mentions: cl.commentCount,
        users: cl.uniqueUserCount,
        affectedPosts: cl.affectedPostsCount,
        growth: cl.growthRate,
        priority: cl.priority,
        representativeComments: cl.representativeComments,
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  }),
);

/** GET /v1/comment-intelligence/clusters/:id/comments */
commentIntelligenceRouter.get(
  "/clusters/:id/comments",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const cluster = await CommentClusterModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!cluster) throw ApiError.notFound("Cluster not found");

    let comments: Array<Record<string, any>> = [];
    const commentIds = cluster.commentIds || [];

    if (commentIds.length > 0) {
      const scope = await platformScopeFilter(creatorId);
      comments = await ContentCommentModel.find({
        _id: { $in: commentIds },
        creatorId,
        ...scope,
        isSpam: false,
      })
        .sort({ publishedAt: -1 })
        .lean();
    } else if (cluster.representativeComments?.length) {
      const scope = await platformScopeFilter(creatorId);
      comments = await ContentCommentModel.find({
        creatorId,
        ...scope,
        isSpam: false,
        text: { $in: cluster.representativeComments },
      })
        .sort({ publishedAt: -1 })
        .lean();
    }

    if (comments.length === 0 && cluster.topic) {
      const intentFilter =
        cluster.clusterType === "complaint"
          ? { intent: "complaint" }
          : cluster.clusterType === "purchase_intent"
            ? { $or: [{ intent: "purchase_intent" }, { intents: "purchase_intent" }] }
            : {};

      comments = await ContentCommentModel.find({
        creatorId,
        isSpam: false,
        topic: new RegExp(cluster.topic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
        ...intentFilter,
      })
        .sort({ publishedAt: -1 })
        .limit(50)
        .lean();
    }

    res.json({
      success: true,
      data: {
        cluster: {
          id: cluster._id,
          name: cluster.name,
          topic: cluster.topic,
          clusterType: cluster.clusterType,
          commentCount: cluster.commentCount,
        },
        comments: comments.map(mapCommentPreview),
      },
    });
  }),
);

/** GET /v1/comment-intelligence/complaints */
commentIntelligenceRouter.get(
  "/complaints",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const items = await CommentClusterModel.find({ creatorId, clusterType: "complaint" })
      .sort({ growthRate: -1, commentCount: -1 })
      .lean();

    res.json({
      success: true,
      data: items.map((cl) => ({
        id: cl._id,
        complaint: cl.name,
        topic: cl.topic,
        mentions: cl.commentCount,
        users: cl.uniqueUserCount,
        growth: cl.growthRate,
        affectedPosts: cl.affectedPostsCount,
        representativeComments: cl.representativeComments,
      })),
    });
  }),
);

/** GET /v1/comment-intelligence/purchase-intent */
commentIntelligenceRouter.get(
  "/purchase-intent",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;

    const scope = await platformScopeFilter(creatorId);
    const [cluster, comments] = await Promise.all([
      CommentClusterModel.find({ creatorId, clusterType: "purchase_intent" }).lean(),
      ContentCommentModel.find({
        creatorId,
        ...scope,
        isSpam: false,
        $or: [{ intent: "purchase_intent" }, { intents: "purchase_intent" }],
      })
        .sort({ likes: -1 })
        .limit(50)
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        total: comments.length,
        clusters: cluster.map(mapClusterToRequest),
        comments: comments.map(mapCommentPreview),
      },
    });
  }),
);

/** GET /v1/comment-intelligence/important */
commentIntelligenceRouter.get(
  "/important",
  validate({
    query: z.object({
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().min(1).max(50).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { page, limit } = req.query as any;

    const scope = await platformScopeFilter(creatorId);
    const filter = { creatorId, ...scope, isSpam: false, priority: { $in: ["high", "medium"] } };
    const [items, total] = await Promise.all([
      ContentCommentModel.find(filter)
        .sort({ priority: 1, likes: -1, publishedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ContentCommentModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items.map((c) => ({
        id: c._id,
        text: c.text,
        intent: c.intent,
        sentiment: c.sentiment,
        priority: c.priority,
        priorityReasons: c.priorityReasons,
        topic: c.topic,
        entities: c.entities,
        likes: c.likes,
        publishedAt: c.publishedAt,
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  }),
);

/** GET /v1/comment-intelligence/alerts */
commentIntelligenceRouter.get(
  "/alerts",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const status = (req.query.status as string) || "open";
    const items = await CommentAlertModel.find({ creatorId, status })
      .sort({ triggeredAt: -1 })
      .limit(50)
      .lean();

    res.json({ success: true, data: items });
  }),
);

/** PATCH /v1/comment-intelligence/alerts/:id/dismiss */
commentIntelligenceRouter.patch(
  "/alerts/:id/dismiss",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const alert = await CommentAlertModel.findOneAndUpdate(
      { _id: req.params.id, creatorId },
      { $set: { status: "dismissed" } },
      { new: true },
    );
    if (!alert) throw ApiError.notFound("Alert not found");
    res.json({ success: true, data: alert });
  }),
);

/** POST /v1/comment-intelligence/summary */
commentIntelligenceRouter.post(
  "/summary",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;

    const [overviewRes, clusters] = await Promise.all([
      ContentCommentModel.aggregate([
        { $match: { creatorId, isSpam: false } },
        {
          $facet: {
            total: [{ $count: "count" }],
            sentiment: [{ $group: { _id: "$sentiment", count: { $sum: 1 } } }],
          },
        },
      ]),
      CommentClusterModel.find({ creatorId }).sort({ intelligenceScore: -1 }).limit(10).lean(),
    ]);

    const facet = overviewRes[0] || { total: [], sentiment: [] };
    const total = facet.total[0]?.count || 0;
    const sentimentMap = Object.fromEntries(facet.sentiment.map((s: any) => [s._id, s.count]));
    const base = total || 1;

    const overview = {
      totalComments: total,
      sentiment: {
        positive: (sentimentMap.positive || 0) / base,
        neutral: (sentimentMap.neutral || 0) / base,
        negative: (sentimentMap.negative || 0) / base,
      },
      intentCounts: {
        purchaseIntent: await ContentCommentModel.countDocuments({
          creatorId,
          isSpam: false,
          intent: "purchase_intent",
        }),
      },
      highPriorityCount: await ContentCommentModel.countDocuments({
        creatorId,
        priority: "high",
        isSpam: false,
      }),
    };

    const overviewForSummary = {
      totalComments: total,
      analyzedComments: total,
      spamFiltered: 0,
      sentiment: {
        positive: sentimentMap.positive || 0,
        neutral: sentimentMap.neutral || 0,
        negative: sentimentMap.negative || 0,
        mixed: sentimentMap.mixed || 0,
        positivePct: Math.round(((sentimentMap.positive || 0) / base) * 100),
        neutralPct: Math.round(((sentimentMap.neutral || 0) / base) * 100),
        negativePct: Math.round(((sentimentMap.negative || 0) / base) * 100),
      },
      intentCounts: {
        questions: 0,
        contentRequests: 0,
        complaints: 0,
        purchaseIntent: overview.intentCounts.purchaseIntent,
        praise: 0,
        collaborationRequests: 0,
      },
      highPriorityCount: overview.highPriorityCount,
      topTopics: [],
      lastAnalyzedAt: new Date().toISOString(),
    };

    const evidenceComments = await getEvidenceComments(creatorId);
    const summaryInput = buildSummaryInput(
      overviewForSummary,
      clusters.map((c) => ({
        id: String(c._id),
        clusterType: c.clusterType,
        name: c.name,
        description: c.description || "",
        topic: c.topic,
        commentCount: c.commentCount,
        uniqueUserCount: c.uniqueUserCount,
        affectedPostsCount: c.affectedPostsCount,
        growthRate: c.growthRate,
        intelligenceScore: c.intelligenceScore,
        priority: c.priority,
        confidence: c.confidence,
        representativeComments: c.representativeComments || [],
        commentIds: (c.commentIds || []).map(String),
        scores: c.scores || { demand: 0, growth: 0, uniqueUsers: 0, engagement: 0, recency: 0, confidence: 0 },
      })),
      evidenceComments.map((c) => ({
        text: c.text,
        authorId: c.authorId,
        intent: c.intent,
        sentiment: c.sentiment,
        likes: c.likes,
      })),
    );
    const summary = await generateAiSummary(summaryInput);
    const digest = await getWeeklyDigest(creatorId);
    const enrichedSummary = `${summary}\n\n${digest.narrative}`;

    await CommentInsightModel.findOneAndUpdate(
      { creatorId, type: "weekly_summary" },
      {
        $set: {
          title: digest.title,
          summary: enrichedSummary,
          score: 0,
          evidenceCount: total,
          meta: { digest },
        },
      },
      { upsert: true },
    );

    res.json({
      success: true,
      data: {
        summary: enrichedSummary,
        totalComments: total,
        digest,
        evidenceComments: evidenceComments.map(mapCommentPreview),
      },
    });
  }),
);
