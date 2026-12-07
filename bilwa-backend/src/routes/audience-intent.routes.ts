import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  requireAuth,
  validate,
  AudienceIntentModel,
} from "../lib/index.js";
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
  queueAudienceIntentAggregation,
  updateIntentActionStatus,
} from "../lib/audienceIntent/service.js";
import { ACTION_TYPES, ACTION_STATUSES, buildAudienceIntentOverview } from "../lib/audienceIntent/engine.js";

export const audienceIntentRouter = Router();
audienceIntentRouter.use(requireAuth);

/** POST /v1/audience-intent/analyze */
audienceIntentRouter.post(
  "/analyze",
  validate({
    query: z.object({
      async: z.coerce.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const jobId = `intent_${creatorId}_${Date.now()}`;

    if (req.query.async) {
      await queueAudienceIntentAggregation(creatorId);
      res.json({
        success: true,
        data: { job_id: jobId, status: "queued" },
      });
      return;
    }

    const overview = await persistAudienceIntents(creatorId);
    await persistIntentAlerts(creatorId);
    res.json({
      success: true,
      data: {
        job_id: jobId,
        status: "completed",
        overview,
      },
    });
  }),
);

/** GET /v1/audience-intent/overview */
audienceIntentRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const intents = await AudienceIntentModel.find({ creatorId }).sort({ priorityScore: -1 }).lean();
    res.json({ success: true, data: buildAudienceIntentOverview(intents.map(mapAudienceIntentDoc) as any) });
  }),
);

/** GET /v1/audience-intent/intents */
audienceIntentRouter.get(
  "/intents",
  validate({
    query: z.object({
      category: z.enum(["content_demand", "commercial_intent", "problem_risk", "relationship"]).optional(),
      lifecycleStatus: z.enum(["NEW", "EMERGING", "RISING", "MATURE", "DECLINING", "ARCHIVED"]).optional(),
      includeArchived: z.coerce.boolean().optional(),
      min_score: z.coerce.number().min(0).max(100).optional(),
      page: z.coerce.number().int().positive().default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { category, lifecycleStatus, includeArchived, min_score, page, limit } = req.query as any;
    const filter: Record<string, unknown> = { creatorId };
    if (category) filter.category = category;
    if (lifecycleStatus) filter.lifecycleStatus = lifecycleStatus;
    else if (!includeArchived) filter.lifecycleStatus = { $ne: "ARCHIVED" };
    if (min_score != null) filter.priorityScore = { $gte: min_score };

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

/** GET /v1/audience-intent/intents/:id */
audienceIntentRouter.get(
  "/intents/:id",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const intent = await AudienceIntentModel.findOne({
      creatorId,
      $or: [{ _id: req.params.id }, { pub_id: req.params.id }],
    }).lean();
    if (!intent) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data: mapAudienceIntentDoc(intent) });
  }),
);

/** GET /v1/audience-intent/intents/:id/evidence */
audienceIntentRouter.get(
  "/intents/:id/evidence",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await getIntentEvidence(creatorId, req.params.id);
    if (!data) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data });
  }),
);

/** GET /v1/audience-intent/intents/:id/metrics */
audienceIntentRouter.get(
  "/intents/:id/metrics",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await getIntentMetricsHistory(creatorId, req.params.id);
    if (!data) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data });
  }),
);

/** POST /v1/audience-intent/intents/:id/ideas */
audienceIntentRouter.post(
  "/intents/:id/ideas",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await generateIdeasForIntent(creatorId, req.params.id);
    if (!data) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data });
  }),
);

/** GET /v1/audience-intent/digest/weekly */
audienceIntentRouter.get(
  "/digest/weekly",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const digest = await getWeeklyDigest(creatorId);
    res.json({ success: true, data: digest });
  }),
);

/** GET /v1/audience-intent/faq-opportunities */
audienceIntentRouter.get(
  "/faq-opportunities",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const data = await getFaqOpportunities(creatorId);
    res.json({ success: true, data });
  }),
);

/** POST /v1/audience-intent/intents/:id/integrations/content-gap */
audienceIntentRouter.post(
  "/intents/:id/integrations/content-gap",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const result = await pushIntentToContentGap(creatorId, req.params.id);
    if (!result) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data: result });
  }),
);

/** POST /v1/audience-intent/intents/:id/integrations/crm-opportunity */
audienceIntentRouter.post(
  "/intents/:id/integrations/crm-opportunity",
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

/** GET /v1/audience-intent/intents/:id/integrations/collaboration-finder */
audienceIntentRouter.get(
  "/intents/:id/integrations/collaboration-finder",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const intent = await AudienceIntentModel.findOne({
      creatorId,
      $or: [{ _id: req.params.id }, { pub_id: req.params.id }],
    }).lean();
    if (!intent) throw ApiError.notFound("Audience intent not found");
    res.json({ success: true, data: getCollaborationFinderPrefill(mapAudienceIntentDoc(intent)) });
  }),
);

/** POST /v1/audience-intent/actions/:id/status */
audienceIntentRouter.post(
  "/actions/:id/status",
  validate({
    body: z.object({
      actionType: z.enum(ACTION_TYPES as unknown as [string, ...string[]]),
      status: z.enum(ACTION_STATUSES as unknown as [string, ...string[]]),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { actionType, status } = req.body;
    const updated = await updateIntentActionStatus(creatorId, req.params.id, actionType as any, status);
    if (!updated) throw ApiError.notFound("Audience intent or action not found");
    res.json({ success: true, data: updated });
  }),
);
