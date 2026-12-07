import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  requireAuth,
  validate,
  CollaborationAnalysisModel,
  CollaborationCandidateModel,
  ContentItemModel,
  CreatorModel,
  CrmBrandModel,
  COLLABORATION_GOALS,
  MATCH_TYPES,
  SHORTLIST_STATUSES,
  env,
} from "../lib/index.js";
import { logger } from "../lib/logger/index.js";
import {
  hasConnectedInstagram,
  stripInstagramPlatforms,
} from "../lib/crm/instagramAccess.js";

export const collaborationFinderRouter = Router();

collaborationFinderRouter.use(requireAuth);

const INTELLIGENCE_BASE_URL = env.INTELLIGENCE_SERVICE_URL || "http://localhost:4003";

function intelligenceServiceHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(env.INTELLIGENCE_API_KEY ? { Authorization: `Bearer ${env.INTELLIGENCE_API_KEY}` } : {}),
  };
}

const goalSchema = z.enum(COLLABORATION_GOALS as unknown as [string, ...string[]]);
const platformSchema = z.enum(["youtube", "tiktok", "instagram"]);

function mapCandidateDoc(candidate: any, rank?: number) {
  return {
    id: String(candidate._id),
    pubId: candidate.pub_id,
    analysisId: String(candidate.analysisId),
    candidateKey: candidate.candidateKey,
    platform: candidate.platform,
    platformCreatorId: candidate.platformCreatorId,
    username: candidate.username,
    displayName: candidate.displayName,
    bio: candidate.bio,
    profileUrl: candidate.profileUrl,
    followers: candidate.followers,
    country: candidate.country,
    language: candidate.language,
    verified: candidate.verified,
    niche: candidate.niche,
    topics: candidate.topics,
    formats: candidate.formats,
    engagementRate: candidate.engagementRate,
    matchType: candidate.matchType,
    compatibilityScore: candidate.compatibilityScore,
    scores: {
      topicScore: candidate.topicScore,
      complementarityScore: candidate.complementarityScore,
      audienceAffinityScore: candidate.audienceAffinityScore,
      engagementScore: candidate.engagementScore,
      sizeScore: candidate.sizeScore,
      formatScore: candidate.formatScore,
      languageScore: candidate.languageScore,
      geographyScore: candidate.geographyScore,
    },
    confidence: candidate.confidence,
    whyReasons: candidate.whyReasons,
    estimatedAudienceAffinityLabel: candidate.estimatedAudienceAffinityLabel,
    ideas: candidate.ideas,
    rank: rank ?? candidate.rank,
    shortlistStatus: candidate.shortlistStatus,
    shortlistNotes: candidate.shortlistNotes,
    crmBrandId: candidate.crmBrandId ? String(candidate.crmBrandId) : null,
    createdAt: candidate.createdAt,
    updatedAt: candidate.updatedAt,
  };
}

async function resolveTargetProfile(creatorId: string | { toString(): string }) {
  const userId = String(creatorId);
  const igConnected = await hasConnectedInstagram(userId);
  const [creator, items] = await Promise.all([
    CreatorModel.findOne({ userId }).lean(),
    ContentItemModel.find({
      creatorId: userId,
      ...(igConnected ? {} : { platform: { $ne: "instagram" } }),
    })
      .sort({ publishedAt: -1 })
      .limit(50)
      .lean(),
  ]);

  const eligibleAccounts = (creator?.accounts ?? []).filter((a) => {
    if (!["youtube", "tiktok", "instagram"].includes(a.platform)) return false;
    if (a.platform === "instagram") {
      return Boolean(a.metaUserAccessToken) && !a.needsReconnect;
    }
    return true;
  });

  const primaryAccount = eligibleAccounts[0];

  const platform: "youtube" | "tiktok" | "instagram" =
    primaryAccount &&
    (primaryAccount.platform === "youtube" ||
      primaryAccount.platform === "tiktok" ||
      (primaryAccount.platform === "instagram" && igConnected))
      ? (primaryAccount.platform as "youtube" | "tiktok" | "instagram")
      : "youtube";
  const followers = primaryAccount?.followers || creator?.followers || creator?.stats?.totalAudience || 0;
  const engagementRate = primaryAccount?.engagementRate || creator?.stats?.avgEngagement || creator?.engagement || 0;

  return {
    profile: {
      platform,
      username: primaryAccount?.handle || creator?.handle || "creator",
      displayName: creator?.name || "Creator",
      bio: creator?.bio || "",
      followers,
      following: null,
      verified: creator?.verified || primaryAccount?.verified || false,
      contentCount: items.length,
      country: creator?.country || null,
      language: creator?.kit?.languages?.[0] || "en",
      niche: creator?.niche || creator?.category || null,
      category: creator?.category || null,
      primaryFormat: creator?.kit?.primaryFormat || null,
      engagementRate,
    },
    contents: items.map((item) => ({
      id: String(item._id),
      platform: item.platform,
      caption: item.caption,
      contentType: item.contentType,
      publishedAt: item.publishedAt ? new Date(item.publishedAt).toISOString() : new Date().toISOString(),
      views: item.views,
      likes: item.likes,
      commentsCount: item.commentsCount,
      shares: item.shares,
      topic: item.topic,
    })),
  };
}

/* ==========================================================================
   OVERVIEW
   ========================================================================== */

/** GET /v1/collaboration-finder/overview */
collaborationFinderRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const [latestAnalysis, totalCandidates, savedCount] = await Promise.all([
      CollaborationAnalysisModel.findOne({ creatorId, status: "completed" })
        .sort({ createdAt: -1 })
        .lean(),
      CollaborationCandidateModel.countDocuments({ creatorId }),
      CollaborationCandidateModel.countDocuments({ creatorId, shortlistStatus: "saved" }),
    ]);

    res.json({
      success: true,
      data: {
        hasResults: totalCandidates > 0,
        totalCandidates,
        savedCount,
        lastAnalyzedAt: latestAnalysis?.completedAt || latestAnalysis?.createdAt || null,
        lastGoal: latestAnalysis?.goal || null,
        latestAnalysisId: latestAnalysis ? String(latestAnalysis._id) : null,
        topMatchScore:
          totalCandidates > 0
            ? (
                await CollaborationCandidateModel.findOne({ creatorId })
                  .sort({ compatibilityScore: -1 })
                  .select("compatibilityScore")
                  .lean()
              )?.compatibilityScore || 0
            : 0,
      },
    });
  }),
);

/* ==========================================================================
   ANALYZE
   ========================================================================== */

/** POST /v1/collaboration-finder/analyze */
collaborationFinderRouter.post(
  "/analyze",
  validate({
    body: z.object({
      goal: goalSchema.default("content_collaboration"),
      filters: z
        .object({
          platforms: z.array(platformSchema).optional(),
          country: z.string().optional(),
          minFollowers: z.number().nonnegative().optional(),
          maxFollowers: z.number().nonnegative().optional(),
        })
        .optional()
        .default({}),
      limit: z.number().int().min(1).max(50).optional().default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { goal, filters, limit } = req.body;
    const igConnected = await hasConnectedInstagram(creatorId);

    const scopedFilters = {
      ...filters,
      platforms: stripInstagramPlatforms(filters?.platforms, igConnected),
    };

    const { profile, contents } = await resolveTargetProfile(creatorId);

    let engineResult: any = null;
    try {
      const intelRes = await fetch(`${INTELLIGENCE_BASE_URL}/v1/collaboration-finder/analyze-engine`, {
        method: "POST",
        headers: intelligenceServiceHeaders(),
        body: JSON.stringify({
          creatorId: String(creatorId),
          target: profile,
          contents,
          goal,
          filters: scopedFilters,
          limit,
        }),
      });

      if (!intelRes.ok) {
        const errText = await intelRes.text();
        throw new Error(`intelligence-service error: ${intelRes.status} ${errText}`);
      }

      const payload = (await intelRes.json()) as { data?: Record<string, unknown> };
      engineResult = payload.data;
    } catch (err) {
      logger.error("[collaborationFinder] analyze-engine call failed", {
        err: err instanceof Error ? err.message : String(err),
      });
      throw ApiError.internal("Collaboration analysis failed. Ensure intelligence-service is running.");
    }

    await CollaborationCandidateModel.deleteMany({ creatorId });

    const analysis = await CollaborationAnalysisModel.create({
      creatorId,
      goal,
      filters: scopedFilters,
      status: "completed",
      targetProfile: profile,
      targetTopics: engineResult.targetTopics || [],
      targetFormats: engineResult.targetFormats || [],
      discoveredCount: engineResult.discoveredCount || 0,
      filteredCount: engineResult.filteredCount || 0,
      analyzedCount: engineResult.analyzedCount || 0,
      completedAt: new Date(),
    });

    const candidateDocs = (engineResult.candidates || [])
      .filter((c: any) => igConnected || c.platform !== "instagram")
      .map((c: any, idx: number) => ({
      creatorId,
      analysisId: analysis._id,
      candidateKey: `${c.platform}:${c.platformCreatorId}`,
      platform: c.platform,
      platformCreatorId: c.platformCreatorId,
      username: c.username,
      displayName: c.displayName,
      bio: c.bio,
      profileUrl: c.profileUrl,
      followers: c.followers,
      country: c.country,
      language: c.language,
      verified: c.verified,
      niche: c.niche,
      topics: c.topics,
      formats: c.formats,
      engagementRate: c.engagementRate,
      matchType: c.matchType,
      compatibilityScore: c.compatibilityScore,
      topicScore: c.scores?.topicScore || 0,
      complementarityScore: c.scores?.complementarityScore || 0,
      audienceAffinityScore: c.scores?.audienceAffinityScore || 0,
      engagementScore: c.scores?.engagementScore || 0,
      sizeScore: c.scores?.sizeScore || 0,
      formatScore: c.scores?.formatScore || 0,
      languageScore: c.scores?.languageScore || 0,
      geographyScore: c.scores?.geographyScore || 0,
      confidence: c.confidence,
      whyReasons: c.whyReasons,
      estimatedAudienceAffinityLabel: c.estimatedAudienceAffinityLabel || "estimated",
      ideas: c.ideas || [],
      rank: idx + 1,
      shortlistStatus: "none",
    }));

    if (candidateDocs.length > 0) {
      await CollaborationCandidateModel.insertMany(candidateDocs);
    }

    res.json({
      success: true,
      data: {
        jobId: String(analysis._id),
        status: "completed",
        discoveredCount: analysis.discoveredCount,
        analyzedCount: analysis.analyzedCount,
        candidateCount: candidateDocs.length,
      },
    });
  }),
);

/* ==========================================================================
   RESULTS
   ========================================================================== */

/** GET /v1/collaboration-finder/results */
collaborationFinderRouter.get(
  "/results",
  validate({
    query: z.object({
      goal: goalSchema.optional(),
      platform: platformSchema.optional(),
      match_type: z.enum(MATCH_TYPES as unknown as [string, ...string[]]).optional(),
      min_score: z.coerce.number().min(0).max(100).optional(),
      shortlist: z.enum(SHORTLIST_STATUSES as unknown as [string, ...string[]]).optional(),
      page: z.coerce.number().int().min(1).optional().default(1),
      limit: z.coerce.number().int().min(1).max(50).optional().default(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const { goal, platform, match_type, min_score, shortlist, page, limit } = req.query as any;
    const igConnected = await hasConnectedInstagram(creatorId);

    if (platform === "instagram" && !igConnected) {
      throw ApiError.businessRule(
        "Connect Instagram on Manage accounts to see Instagram collaboration matches.",
      );
    }

    const filter: any = { creatorId };
    if (platform) filter.platform = platform;
    else if (!igConnected) filter.platform = { $ne: "instagram" };
    if (match_type) filter.matchType = match_type;
    if (min_score != null) filter.compatibilityScore = { $gte: min_score };
    if (shortlist) filter.shortlistStatus = shortlist;

    if (goal) {
      const analysis = await CollaborationAnalysisModel.findOne({ creatorId, goal, status: "completed" })
        .sort({ createdAt: -1 })
        .lean();
      if (analysis) filter.analysisId = analysis._id;
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      CollaborationCandidateModel.find(filter).sort({ rank: 1, compatibilityScore: -1 }).skip(skip).limit(limit).lean(),
      CollaborationCandidateModel.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items: items.map((item) => mapCandidateDoc(item)),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  }),
);

/** GET /v1/collaboration-finder/results/:id */
collaborationFinderRouter.get(
  "/results/:id",
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const candidate = await CollaborationCandidateModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!candidate) throw ApiError.notFound("Collaboration match not found");

    const analysis = await CollaborationAnalysisModel.findOne({ _id: candidate.analysisId, creatorId }).lean();

    res.json({
      success: true,
      data: {
        ...mapCandidateDoc(candidate),
        analysis: analysis
          ? {
              id: String(analysis._id),
              goal: analysis.goal,
              targetProfile: analysis.targetProfile,
              targetTopics: analysis.targetTopics,
              targetFormats: analysis.targetFormats,
              completedAt: analysis.completedAt,
            }
          : null,
      },
    });
  }),
);

/* ==========================================================================
   SAVE / CRM
   ========================================================================== */

/** POST /v1/collaboration-finder/results/:id/save */
collaborationFinderRouter.post(
  "/results/:id/save",
  validate({
    body: z.object({
      status: z.enum(["saved", "dismissed", "none"]).default("saved"),
      notes: z.string().optional().default(""),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const candidate = await CollaborationCandidateModel.findOneAndUpdate(
      { _id: req.params.id, creatorId },
      {
        $set: {
          shortlistStatus: req.body.status,
          shortlistNotes: req.body.notes,
        },
      },
      { new: true },
    ).lean();

    if (!candidate) throw ApiError.notFound("Collaboration match not found");
    res.json({ success: true, data: mapCandidateDoc(candidate) });
  }),
);

/** POST /v1/collaboration-finder/results/:id/crm */
collaborationFinderRouter.post(
  "/results/:id/crm",
  validate({
    body: z.object({
      notes: z.string().optional().default(""),
    }),
  }),
  asyncHandler(async (req, res) => {
    const creatorId = req.authUserId!;
    const candidate = await CollaborationCandidateModel.findOne({ _id: req.params.id, creatorId }).lean();
    if (!candidate) throw ApiError.notFound("Collaboration match not found");

    if (candidate.crmBrandId) {
      const existingBrand = await CrmBrandModel.findOne({ _id: candidate.crmBrandId, creatorId }).lean();
      if (existingBrand) {
        res.json({
          success: true,
          data: {
            crmBrandId: String(existingBrand._id),
            brand: existingBrand,
            alreadyExists: true,
            partnerType: existingBrand.partnerType || "creator",
          },
        });
        return;
      }
    }

    const existingPartner = await CrmBrandModel.findOne({
      creatorId,
      partnerType: "creator",
      platform: candidate.platform,
      handle: candidate.username,
    }).lean();

    if (existingPartner) {
      await CollaborationCandidateModel.updateOne(
        { _id: candidate._id },
        { $set: { crmBrandId: existingPartner._id, shortlistStatus: "saved" } },
      );
      res.json({
        success: true,
        data: {
          crmBrandId: String(existingPartner._id),
          brand: existingPartner,
          alreadyExists: true,
          partnerType: "creator",
        },
      });
      return;
    }

    const topIdea = candidate.ideas?.[0];
    const crmNotes = [
      req.body.notes,
      `Source: Collaboration Finder`,
      `Platform: ${candidate.platform}`,
      `@${candidate.username}`,
      candidate.followers ? `Followers: ${candidate.followers.toLocaleString()}` : "",
      `Compatibility: ${candidate.compatibilityScore}/100`,
      `Match type: ${candidate.matchType}`,
      candidate.whyReasons?.length ? `Why: ${candidate.whyReasons.join("; ")}` : "",
      topIdea ? `Suggested collaboration: ${topIdea.title}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const brand = await CrmBrandModel.create({
      creatorId,
      partnerType: "creator",
      companyName: candidate.displayName,
      website: candidate.profileUrl || "",
      industry: candidate.niche || candidate.topics?.[0]?.topic || "",
      country: candidate.country || "",
      contactPerson: candidate.displayName,
      platform: candidate.platform,
      handle: candidate.username,
      followers: candidate.followers,
      source: "collaboration_finder",
      notes: crmNotes,
    });

    await CollaborationCandidateModel.updateOne(
      { _id: candidate._id },
      { $set: { crmBrandId: brand._id, shortlistStatus: "saved" } },
    );

    res.status(201).json({
      success: true,
      data: {
        crmBrandId: String(brand._id),
        brand,
        partnerType: "creator",
      },
    });
  }),
);

/* ==========================================================================
   SAMPLE DATA
   ========================================================================== */

/** POST /v1/collaboration-finder/sample-data */
collaborationFinderRouter.post(
  "/sample-data",
  asyncHandler(async (_req, _res) => {
    throw ApiError.businessRule(
      "Sample/demo data has been disabled. Use real account data or imports instead.",
    );
  }),
);
