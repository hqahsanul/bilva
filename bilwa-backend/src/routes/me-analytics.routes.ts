import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  EventModel,
  getRedis,
  logger,
  OrganizerReportScheduleModel,
  paginationQuerySchema,
  requireAuth,
  validate,
} from "../lib/index.js";
import { BrandModel } from "../lib/models/brand.model.js";
import { buildAnalyticsDashboard, buildOrganizerOverview } from "../lib/analytics/build-dashboard.js";
import {
  generateBrandInsight,
  getLatestBrandInsight,
} from "../lib/analytics/brand-sentiment-research.js";
import {
  ensureFreshListeningSnapshot,
  generateListeningSnapshot,
  getListeningSnapshotsByTrack,
  viewListeningSnapshot,
} from "../lib/socialListening/engine.js";
import { MAX_LISTENING_TRACKS, saveBrandListeningTracks, getBrandListeningTracks } from "../lib/socialListening/tracks.js";
import { resolveOwnerScope, type OwnerScope } from "../lib/events/event-organizer.js";
import {
  CONTENT_TYPES,
  ensureFreshViralTrendRadar,
  generateTrendContent,
  generateTrendPlaybook,
  generateViralTrendRadar,
  getViralTrendHistory,
  type RadarOwner,
} from "../lib/trends/viralTrendRadar.js";

export const meAnalyticsRouter = Router();

const TREND_RADAR_FRESH_MS = 60 * 60 * 1000;

function scopeToRadarOwner(scope: OwnerScope): RadarOwner {
  return scope.kind === "brand"
    ? { kind: "brand", brandId: scope.brandId }
    : { kind: "creator", creatorId: scope.creatorId };
}

const radarPreferencesSchema = z
  .object({
    niche: z.string().max(120).optional(),
    audience: z.string().max(120).optional(),
    country: z.string().max(80).optional(),
    platform: z.string().max(40).optional(),
    goal: z.string().max(80).optional(),
  })
  .optional();

const trendContentBody = z.object({
  contentType: z.enum(CONTENT_TYPES),
  trend: z.object({
    name: z.string().min(1).max(160),
    headline: z.string().max(280).optional(),
    platform: z.string().max(40).optional(),
    kind: z.string().max(40).optional(),
    region: z.string().max(80).optional(),
    opportunity: z.string().max(600).optional(),
  }),
  preferences: radarPreferencesSchema,
});

function computeNextRunAt(frequency: "weekly" | "monthly", from = new Date()) {
  const next = new Date(from);
  if (frequency === "weekly") {
    next.setUTCDate(next.getUTCDate() + 7);
  } else {
    next.setUTCMonth(next.getUTCMonth() + 1);
  }
  return next;
}

const createScheduleBody = z
  .object({
    scope: z.enum(["all_events", "event"]),
    eventId: z.string().regex(/^evt_[A-Za-z0-9]+$/).max(64).optional(),
    frequency: z.enum(["weekly", "monthly"]),
    timezone: z.string().max(64).optional(),
  })
  .refine((d) => d.scope !== "event" || !!d.eventId, {
    message: "eventId is required when scope is event",
    path: ["eventId"],
  });

meAnalyticsRouter.get(
  "/overview",
  requireAuth,
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    res.json(await buildOrganizerOverview(scope));
  }),
);

meAnalyticsRouter.get(
  "/dashboard",
  requireAuth,
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    res.json(await buildAnalyticsDashboard(scope));
  }),
);

/* ---------------------- Viral trend radar (creators + brands) ---------------------- */

meAnalyticsRouter.get(
  "/trend-radar",
  requireAuth,
  asyncHandler(async (req, res) => {
    const owner = scopeToRadarOwner(await resolveOwnerScope(req.user!));
    const ownerIdStr = owner.kind === "brand" ? owner.brandId.toString() : owner.creatorId.toString();
    const cacheKey = `trend_radar:${owner.kind}:${ownerIdStr}`;
    const redis = getRedis();

    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        res.json(JSON.parse(cached));
        return;
      }
    } catch (err) {
      logger.warn("failed to read trend radar from redis", { err: err instanceof Error ? err.message : String(err) });
    }

    const [radar, history] = await Promise.all([
      ensureFreshViralTrendRadar(owner, TREND_RADAR_FRESH_MS),
      getViralTrendHistory(owner, 8),
    ]);

    const result = { radar, history };

    try {
      await redis.set(cacheKey, JSON.stringify(result), "EX", 300);
    } catch (err) {
      logger.warn("failed to write trend radar to redis", { err: err instanceof Error ? err.message : String(err) });
    }

    res.json(result);
  }),
);

meAnalyticsRouter.post(
  "/trend-radar/generate",
  requireAuth,
  validate({ body: z.object({ preferences: radarPreferencesSchema }).optional() }),
  asyncHandler(async (req, res) => {
    const owner = scopeToRadarOwner(await resolveOwnerScope(req.user!));
    const body = (req.body ?? {}) as { preferences?: z.infer<typeof radarPreferencesSchema> };
    const radar = await generateViralTrendRadar(owner, body.preferences ?? {});
    if (!radar) throw ApiError.notFound("Profile not found");

    const ownerIdStr = owner.kind === "brand" ? owner.brandId.toString() : owner.creatorId.toString();
    const cacheKey = `trend_radar:${owner.kind}:${ownerIdStr}`;
    try {
      const redis = getRedis();
      await redis.del(cacheKey);
    } catch (err) {
      logger.warn("failed to invalidate trend radar cache", { err: err instanceof Error ? err.message : String(err) });
    }

    res.status(201).json({ radar });
  }),
);

meAnalyticsRouter.post(
  "/trend-radar/content",
  requireAuth,
  validate({ body: trendContentBody }),
  asyncHandler(async (req, res) => {
    const owner = scopeToRadarOwner(await resolveOwnerScope(req.user!));
    const body = req.body as z.infer<typeof trendContentBody>;
    const content = await generateTrendContent(owner, body.contentType, body.trend, body.preferences ?? {});
    if (!content) throw ApiError.notFound("Profile not found");
    res.json({ content });
  }),
);

const trendPlaybookBody = z.object({
  trend: z.object({
    name: z.string().min(1).max(160),
    headline: z.string().max(280).optional(),
    platform: z.string().max(40).optional(),
    kind: z.string().max(40).optional(),
    region: z.string().max(80).optional(),
    opportunity: z.string().max(600).optional(),
    actionTip: z.string().max(320).optional(),
    hashtags: z.array(z.string().max(60)).max(8).optional(),
    lifecycle: z.string().max(40).optional(),
    score: z.number().optional(),
    creatorFit: z.number().optional(),
    audienceMatch: z.number().optional(),
    competition: z.string().max(20).optional(),
  }),
  preferences: radarPreferencesSchema,
});

meAnalyticsRouter.post(
  "/trend-radar/playbook",
  requireAuth,
  validate({ body: trendPlaybookBody }),
  asyncHandler(async (req, res) => {
    const owner = scopeToRadarOwner(await resolveOwnerScope(req.user!));
    const body = req.body as z.infer<typeof trendPlaybookBody>;
    const playbook = await generateTrendPlaybook(owner, body.trend, body.preferences ?? {});
    if (!playbook) throw ApiError.notFound("Profile not found");
    res.json({ playbook });
  }),
);

const brandInsightsQuery = z.object({
  topic: z.string().max(120).optional(),
  keywords: z.string().max(200).optional(),
});

const brandInsightsBody = z.object({
  topic: z.string().max(120).optional(),
  keywords: z.string().max(200).optional(),
  refresh: z.boolean().optional(),
});

async function brandInsightPlatform(scope: Extract<Awaited<ReturnType<typeof resolveOwnerScope>>, { kind: "brand" }>) {
  const [dash, brand] = await Promise.all([
    buildAnalyticsDashboard(scope),
    BrandModel.findOne({ pub_id: scope.brandId }).lean(),
  ]);
  return {
    brand,
    platform: {
      brandName: brand?.name ?? "Brand",
      tagline: brand?.tagline ?? undefined,
      focusTags: brand?.focusTags ?? [],
      campaignSpendUSD: dash.campaigns?.totalSpendUSD ?? 0,
      hires: dash.campaigns?.hires ?? 0,
      sponsorshipAccepted: dash.sponsorship.accepted,
      sponsorshipPaidUSD: dash.sponsorship.paidUSD,
      partnershipsActive: dash.partnerships.active,
    },
  };
}

meAnalyticsRouter.get(
  "/brand-insights",
  requireAuth,
  validate({ query: brandInsightsQuery }),
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    if (scope.kind !== "brand") throw ApiError.forbidden("Brand insights are for brand accounts only");

    const q = req.query as z.infer<typeof brandInsightsQuery>;
    if (!q.topic && !q.keywords) {
      const latest = await getLatestBrandInsight(scope.brandId);
      res.json({ insight: latest });
      return;
    }

    const { platform } = await brandInsightPlatform(scope);
    const insight = await generateBrandInsight(scope.brandId, {
      topic: q.topic,
      keywords: q.keywords,
      platform,
    });
    res.json({ insight });
  }),
);

meAnalyticsRouter.post(
  "/brand-insights",
  requireAuth,
  validate({ body: brandInsightsBody }),
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    if (scope.kind !== "brand") throw ApiError.forbidden("Brand insights are for brand accounts only");

    const body = req.body as z.infer<typeof brandInsightsBody>;
    const { platform } = await brandInsightPlatform(scope);
    const insight = await generateBrandInsight(scope.brandId, {
      topic: body.topic,
      keywords: body.keywords,
      platform,
      forceRefresh: body.refresh === true,
    });
    res.json({ insight });
  }),
);

/* ---------------------- Brand: social listening (Brand24-style) ---------------------- */

const listeningTrackSchema = z.object({
  id: z.string().max(64).optional(),
  label: z.string().max(80).optional(),
  topic: z.string().max(120).optional(),
  keywords: z.string().max(200).optional(),
  competitors: z.array(z.string().max(80)).max(5).optional(),
});

const listeningTracksBody = z.object({
  tracks: z.array(listeningTrackSchema).min(1).max(MAX_LISTENING_TRACKS),
});

const listeningQuery = z.object({
  trackId: z.string().max(64),
});

const listeningBody = z.object({
  trackId: z.string().max(64),
  refresh: z.boolean().optional(),
});

const listeningViewBody = z.object({
  trackId: z.string().max(64),
  sources: z.array(z.string().max(20)).max(12).optional(),
  sentiment: z.array(z.enum(["positive", "neutral", "negative"])).max(3).optional(),
  minInfluence: z.number().min(0).max(10).optional(),
});

meAnalyticsRouter.get(
  "/listening/tracks",
  requireAuth,
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    if (scope.kind !== "brand") throw ApiError.forbidden("Social listening is for brand accounts only");
    const tracks = await getBrandListeningTracks(scope.brandId);
    const snapshots = await getListeningSnapshotsByTrack(scope.brandId);
    res.json({ tracks, snapshots });
  }),
);

meAnalyticsRouter.put(
  "/listening/tracks",
  requireAuth,
  validate({ body: listeningTracksBody }),
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    if (scope.kind !== "brand") throw ApiError.forbidden("Social listening is for brand accounts only");
    const body = req.body as z.infer<typeof listeningTracksBody>;
    try {
      const tracks = await saveBrandListeningTracks(scope.brandId, body.tracks);
      const snapshots = await getListeningSnapshotsByTrack(scope.brandId);
      res.json({ tracks, snapshots });
    } catch (err) {
      throw ApiError.badRequest(err instanceof Error ? err.message : "Invalid tracks");
    }
  }),
);

meAnalyticsRouter.get(
  "/listening",
  requireAuth,
  validate({ query: listeningQuery }),
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    if (scope.kind !== "brand") throw ApiError.forbidden("Social listening is for brand accounts only");
    const { trackId } = req.query as z.infer<typeof listeningQuery>;
    const snapshot = await ensureFreshListeningSnapshot(scope.brandId, trackId);
    res.json({ snapshot });
  }),
);

meAnalyticsRouter.post(
  "/listening",
  requireAuth,
  validate({ body: listeningBody }),
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    if (scope.kind !== "brand") throw ApiError.forbidden("Social listening is for brand accounts only");
    const body = req.body as z.infer<typeof listeningBody>;
    const snapshot = await generateListeningSnapshot(scope.brandId, {
      trackId: body.trackId,
      forceRefresh: body.refresh !== false,
    });
    if (!snapshot) throw ApiError.notFound("Track or brand not found");
    res.json({ snapshot });
  }),
);

meAnalyticsRouter.post(
  "/listening/view",
  requireAuth,
  validate({ body: listeningViewBody }),
  asyncHandler(async (req, res) => {
    const scope = await resolveOwnerScope(req.user!);
    if (scope.kind !== "brand") throw ApiError.forbidden("Social listening is for brand accounts only");
    const body = req.body as z.infer<typeof listeningViewBody>;
    const snapshot = await viewListeningSnapshot(scope.brandId, body.trackId, {
      sources: body.sources,
      sentiment: body.sentiment,
      minInfluence: body.minInfluence,
    });
    if (!snapshot) throw ApiError.notFound("No snapshot to filter — run a scan first");
    res.json({ snapshot });
  }),
);

meAnalyticsRouter.get(
  "/report-schedules",
  requireAuth,
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof paginationQuerySchema>;
    const filter = { userId: req.authUserId!, active: true };
    const [data, total] = await Promise.all([
      OrganizerReportScheduleModel.find(filter)
        .sort({ nextRunAt: 1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      OrganizerReportScheduleModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

meAnalyticsRouter.post(
  "/report-schedules",
  requireAuth,
  validate({ body: createScheduleBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createScheduleBody>;
    const scope = await resolveOwnerScope(req.user!);

    if (body.scope === "event" && body.eventId) {
      const event = await EventModel.findById(body.eventId).lean();
      const owned =
        scope.kind === "brand"
          ? event?.ownerBrandId === scope.brandId
          : event?.ownerCreatorId === scope.creatorId;
      if (!event || !owned) throw ApiError.notFound("Event not found");
    }

    const doc = await OrganizerReportScheduleModel.create({
      userId: req.authUserId!,
      ownerKind: scope.kind,
      ownerId: scope.kind === "brand" ? scope.brandId : scope.creatorId,
      scope: body.scope,
      eventId: body.eventId,
      frequency: body.frequency,
      timezone: body.timezone ?? "UTC",
      nextRunAt: computeNextRunAt(body.frequency),
      active: true,
    });
    res.status(201).json(doc);
  }),
);

const scheduleIdParams = z.object({
  scheduleId: z.string().regex(/^ors_[A-Za-z0-9]+$/).max(64),
});

meAnalyticsRouter.delete(
  "/report-schedules/:scheduleId",
  requireAuth,
  validate({ params: scheduleIdParams }),
  asyncHandler(async (req, res) => {
    const { scheduleId } = req.params as z.infer<typeof scheduleIdParams>;
    const doc = await OrganizerReportScheduleModel.findOne({ _id: scheduleId, userId: req.authUserId! });
    if (!doc) throw ApiError.notFound("Schedule not found");
    doc.active = false;
    await doc.save();
    res.status(204).send();
  }),
);
