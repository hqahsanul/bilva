import { Router } from "express";
import { z } from "zod";
import { OpenRouter } from "@openrouter/sdk";
import {
  ApiError,
  asyncHandler,
  requireAuth,
  validate,
  ReputationMonitorModel,
  ReputationMentionModel,
  ReputationAlertModel,
  MONITOR_FREQUENCIES,
  env,
} from "../lib/index.js";
import { scanAndStoreReputation } from "../lib/reputation/scan.js";
import { logger } from "../lib/logger/index.js";

export const reputationRouter = Router();

reputationRouter.use(requireAuth);

const MAX_MONITORS = 10;

/* ==========================================================================
   1. MONITOR JOBS
   ========================================================================== */

/** POST /v1/reputation/monitors — Create a monitor */
reputationRouter.post(
  "/monitors",
  validate({
    body: z.object({
      label: z.string().min(1).max(120),
      keyword: z.string().min(1).max(120),
      extraKeywords: z.string().optional().default(""),
      sources: z
        .array(z.enum(["reddit", "news", "youtube", "all"]))
        .optional()
        .default(["reddit", "news", "youtube"]),
      frequency: z.enum(MONITOR_FREQUENCIES).optional().default("daily"),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const count = await ReputationMonitorModel.countDocuments({ creatorId });
    if (count >= MAX_MONITORS) {
      throw ApiError.businessRule(`Maximum ${MAX_MONITORS} monitors allowed per account.`);
    }
    const monitor = await ReputationMonitorModel.create({ creatorId, ...req.body });
    res.status(201).json({ success: true, data: monitor });
  }),
);

/** GET /v1/reputation/monitors — List monitors */
reputationRouter.get(
  "/monitors",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitors = await ReputationMonitorModel.find({ creatorId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: monitors });
  }),
);

/** GET /v1/reputation/monitors/:id — Single monitor */
reputationRouter.get(
  "/monitors/:id",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitor = await ReputationMonitorModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!monitor) throw ApiError.notFound("Monitor not found");
    res.json({ success: true, data: monitor });
  }),
);

/** PATCH /v1/reputation/monitors/:id — Update label / frequency / paused */
reputationRouter.patch(
  "/monitors/:id",
  validate({
    body: z.object({
      label: z.string().min(1).max(120).optional(),
      extraKeywords: z.string().optional(),
      frequency: z.enum(MONITOR_FREQUENCIES).optional(),
      paused: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitor = await ReputationMonitorModel.findOneAndUpdate(
      { _id: req.params.id, creatorId },
      { $set: req.body },
      { new: true },
    ).lean();
    if (!monitor) throw ApiError.notFound("Monitor not found");
    res.json({ success: true, data: monitor });
  }),
);

/** DELETE /v1/reputation/monitors/:id — Delete monitor + its mentions & alerts */
reputationRouter.delete(
  "/monitors/:id",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitor = await ReputationMonitorModel.findOneAndDelete({
      _id: req.params.id,
      creatorId,
    }).exec();
    if (!monitor) throw ApiError.notFound("Monitor not found");
    await Promise.all([
      ReputationMentionModel.deleteMany({ monitorId: monitor._id }),
      ReputationAlertModel.deleteMany({ monitorId: monitor._id }),
    ]);
    res.json({ success: true, message: "Monitor deleted" });
  }),
);

/* ==========================================================================
   2. ON-DEMAND SCAN
   ========================================================================== */

/** POST /v1/reputation/monitors/:id/scan — Trigger an immediate scan */
reputationRouter.post(
  "/monitors/:id/scan",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitor = await ReputationMonitorModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!monitor) throw ApiError.notFound("Monitor not found");
    if (monitor.paused) throw ApiError.businessRule("Monitor is paused. Resume it first.");

    const result = await scanAndStoreReputation(
      creatorId,
      String(monitor._id),
      monitor.keyword,
      monitor.extraKeywords ?? "",
    );

    await ReputationMonitorModel.updateOne({ _id: monitor._id }, { $set: { lastScannedAt: new Date() } });

    res.json({
      success: true,
      data: { stored: result.stored, alerts: result.alerts, scannedAt: new Date().toISOString() },
    });
  }),
);

/* ==========================================================================
   3. MENTIONS
   ========================================================================== */

/** GET /v1/reputation/mentions — List mentions (filtered) */
reputationRouter.get(
  "/mentions",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitorId = req.query.monitorId ? String(req.query.monitorId) : undefined;
    const sentiment = req.query.sentiment ? String(req.query.sentiment) : undefined;
    const source = req.query.source ? String(req.query.source) : undefined;
    const limit = Math.min(Number(req.query.limit ?? 50), 100);
    const skip = Number(req.query.skip ?? 0);

    const filter: Record<string, unknown> = { creatorId };
    if (monitorId) filter.monitorId = monitorId;
    if (sentiment && ["positive", "neutral", "negative"].includes(sentiment)) {
      filter.sentimentLabel = sentiment;
    }
    if (source) filter.source = source;

    const [mentions, total] = await Promise.all([
      ReputationMentionModel.find(filter)
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ReputationMentionModel.countDocuments(filter),
    ]);

    res.json({ success: true, data: mentions, meta: { total, skip, limit } });
  }),
);

/* ==========================================================================
   4. ALERTS
   ========================================================================== */

/** GET /v1/reputation/alerts — List alerts */
reputationRouter.get(
  "/alerts",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitorId = req.query.monitorId ? String(req.query.monitorId) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;

    const filter: Record<string, unknown> = { creatorId };
    if (monitorId) filter.monitorId = monitorId;
    if (status && ["open", "dismissed"].includes(status)) filter.status = status;

    const alerts = await ReputationAlertModel.find(filter)
      .sort({ triggeredAt: -1 })
      .limit(50)
      .lean();

    res.json({ success: true, data: alerts });
  }),
);

/** PATCH /v1/reputation/alerts/:id/dismiss — Dismiss an alert */
reputationRouter.patch(
  "/alerts/:id/dismiss",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const alert = await ReputationAlertModel.findOneAndUpdate(
      { _id: req.params.id, creatorId },
      { $set: { status: "dismissed" } },
      { new: true },
    ).lean();
    if (!alert) throw ApiError.notFound("Alert not found");
    res.json({ success: true, data: alert });
  }),
);

/* ==========================================================================
   5. ANALYTICS SUMMARY
   ========================================================================== */

/** GET /v1/reputation/analytics/:monitorId — Summary stats */
reputationRouter.get(
  "/analytics/:monitorId",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { monitorId } = req.params;

    const monitor = await ReputationMonitorModel.findOne({ _id: monitorId, creatorId }).lean();
    if (!monitor) throw ApiError.notFound("Monitor not found");

    const [total, positive, neutral, negative, bySource] = await Promise.all([
      ReputationMentionModel.countDocuments({ monitorId }),
      ReputationMentionModel.countDocuments({ monitorId, sentimentLabel: "positive" }),
      ReputationMentionModel.countDocuments({ monitorId, sentimentLabel: "neutral" }),
      ReputationMentionModel.countDocuments({ monitorId, sentimentLabel: "negative" }),
      ReputationMentionModel.aggregate([
        { $match: { monitorId: monitor._id } },
        { $group: { _id: "$source", count: { $sum: 1 }, reach: { $sum: "$estimatedReach" } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const positivePct = total > 0 ? Math.round((positive / total) * 100) : 0;
    const negativePct = total > 0 ? Math.round((negative / total) * 100) : 0;

    res.json({
      success: true,
      data: {
        total,
        positive,
        neutral,
        negative,
        positivePct,
        negativePct,
        sentimentLabel:
          positivePct > 55 ? "positive" : negativePct > 35 ? "negative" : "neutral",
        sourceBreakdown: bySource.map((s) => ({ source: s._id, count: s.count, reach: s.reach })),
        lastScannedAt: monitor.lastScannedAt?.toISOString() ?? null,
      },
    });
  }),
);

/* ==========================================================================
   6. AI REPUTATION SUMMARY
   ========================================================================== */

function stripJsonFence(raw: string) {
  const trimmed = raw.trim();
  return trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim() ?? trimmed;
}

const AiReputationSummarySchema = z.object({
  dailySummary: z.string().min(1).max(2000),
  risks: z.array(z.string().max(400)).max(5).optional().default([]),
  opportunities: z.array(z.string().max(400)).max(5).optional().default([]),
  keyTopics: z.array(z.string().max(60)).max(8).optional().default([]),
});

/** POST /v1/reputation/monitors/:id/ai-summary — Generate AI reputation report */
reputationRouter.post(
  "/monitors/:id/ai-summary",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const monitor = await ReputationMonitorModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!monitor) throw ApiError.notFound("Monitor not found");

    // Gather recent mentions for context
    const recentMentions = await ReputationMentionModel.find({ monitorId: monitor._id })
      .sort({ publishedAt: -1 })
      .limit(20)
      .lean();

    const total = await ReputationMentionModel.countDocuments({ monitorId: monitor._id });
    const positive = await ReputationMentionModel.countDocuments({
      monitorId: monitor._id,
      sentimentLabel: "positive",
    });
    const negative = await ReputationMentionModel.countDocuments({
      monitorId: monitor._id,
      sentimentLabel: "negative",
    });

    const positivePct = total > 0 ? Math.round((positive / total) * 100) : 0;
    const negativePct = total > 0 ? Math.round((negative / total) * 100) : 0;

    const aiInput = {
      keyword: monitor.keyword,
      totalMentions: total,
      positivePct,
      negativePct,
      recentMentions: recentMentions.slice(0, 10).map((m) => ({
        source: m.sourceLabel,
        title: m.title,
        body: m.body?.slice(0, 200),
        sentiment: m.sentimentLabel,
        publishedAt: m.publishedAt,
      })),
    };

    // Try OpenRouter; fall back to heuristic summary
    let result: z.infer<typeof AiReputationSummarySchema>;

    if (env.OPENROUTER_API_KEY?.trim() && env.OPENROUTER_MODEL?.trim()) {
      try {
        const openrouter = new OpenRouter({ apiKey: env.OPENROUTER_API_KEY.trim() });
        const stream = await openrouter.chat.send({
          chatRequest: {
            model: env.OPENROUTER_MODEL.trim(),
            messages: [
              {
                role: "system",
                content:
                  'You are a creator reputation analyst. Return JSON ONLY: { "dailySummary": "3-5 sentences on mention volume, sentiment, and notable events", "risks": ["string", ...up to 5 risks"], "opportunities": ["string", ...up to 5 growth opportunities"], "keyTopics": ["topic1", "topic2", ...up to 8] }. Be specific with numbers.',
              },
              { role: "user", content: JSON.stringify(aiInput).slice(0, 10000) },
            ],
            stream: true,
            maxTokens: 900,
            temperature: 0.35,
          },
        });
        let text = "";
        for await (const chunk of stream) {
          const c = (chunk as any).choices?.[0]?.delta?.content;
          if (c) text += c;
        }
        const parsed = AiReputationSummarySchema.safeParse(
          JSON.parse(stripJsonFence(text)),
        );
        if (parsed.success) {
          result = parsed.data;
        } else {
          throw new Error("Schema mismatch");
        }
      } catch (err) {
        logger.warn("[reputation] AI summary failed, using heuristic", {
          err: err instanceof Error ? err.message : String(err),
        });
        result = heuristicSummary(monitor.keyword, total, positivePct, negativePct, recentMentions);
      }
    } else {
      result = heuristicSummary(monitor.keyword, total, positivePct, negativePct, recentMentions);
    }

    res.json({ success: true, data: result });
  }),
);

function heuristicSummary(
  keyword: string,
  total: number,
  positivePct: number,
  negativePct: number,
  mentions: any[],
): z.infer<typeof AiReputationSummarySchema> {
  const sentiment = positivePct > 55 ? "mostly positive" : negativePct > 35 ? "concerning negative" : "mixed";
  const sources = [...new Set(mentions.map((m) => m.sourceLabel).filter(Boolean))];
  const dailySummary = `Tracked ${total} total mentions of "${keyword}" with ${sentiment} sentiment (${positivePct}% positive, ${negativePct}% negative). ${
    sources.length > 0 ? `Discussion is most active on ${sources.slice(0, 3).join(", ")}.` : ""
  } ${
    negativePct > 40
      ? "Negative sentiment is elevated — recommended to review flagged mentions and respond to criticism."
      : "Sentiment is within healthy range. Continue monitoring for changes."
  }`;

  return {
    dailySummary,
    risks:
      negativePct > 30
        ? [
            "Elevated negative sentiment requires proactive response strategy.",
            "Monitor for news mentions that may amplify controversy.",
          ]
        : ["Continue watching for sentiment shifts after new content drops."],
    opportunities: [
      positivePct > 50
        ? "Amplify top positive mentions in your community posts."
        : "Engage with neutral mentions to shift them positive.",
      "Identify top authors mentioning you for partnership outreach.",
      "Use keyword trends to guide your next content topic.",
    ],
    keyTopics: [...new Set(mentions.flatMap((m) => m.hashtags ?? []).filter(Boolean))].slice(0, 8),
  };
}
