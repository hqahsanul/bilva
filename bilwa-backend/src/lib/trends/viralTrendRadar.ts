import type { Types } from "mongoose";
import { z } from "zod";
import { OpenRouter } from "@openrouter/sdk";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { CreatorModel } from "../models/creator.model.js";
import { BrandModel } from "../models/brand.model.js";
import {
  CreatorViralTrendModel,
  TREND_KINDS,
  TREND_LIFECYCLES,
  TREND_MOMENTUMS,
  TREND_PLATFORMS,
} from "../models/creator-viral-trend.model.js";

/* ------------------------------ Types ------------------------------ */

export type RadarOwner =
  | { kind: "creator"; creatorId: string }
  | { kind: "brand"; brandId: string };

export type RadarPreferences = {
  niche?: string;
  audience?: string;
  country?: string;
  platform?: string;
  goal?: string;
};

export type RadarProfile = {
  ownerKind: "creator" | "brand";
  ownerId: string;
  userId: Types.ObjectId;
  name: string;
  niche: string;
  audience: string;
  country: string;
  platform: string;
  goal: string;
  tags: string[];
  connectedPlatforms: string[];
  followers: number;
};

export type ScoreBreakdown = {
  growthRate: number;
  engagementRate: number;
  searchVolumeGrowth: number;
  crossPlatformMentions: number;
  novelty: number;
};

export type TrendItem = {
  id?: string;
  name: string;
  platform: (typeof TREND_PLATFORMS)[number];
  kind: (typeof TREND_KINDS)[number];
  headline: string;
  region: string;
  lifecycle: (typeof TREND_LIFECYCLES)[number];
  momentum: (typeof TREND_MOMENTUMS)[number];
  score: number;
  scoreBreakdown: ScoreBreakdown;
  velocity: number;
  predictedLifespanDays: number;
  competition: "low" | "medium" | "high";
  creatorFit: number;
  audienceMatch: number;
  growthPct?: number;
  platformDistribution: Array<{ platform: (typeof TREND_PLATFORMS)[number]; sharePct: number }>;
  hashtags: string[];
  sounds: string[];
  opportunity?: string;
  actionTip?: string;
  impact: "low" | "medium" | "high";
};

export const CONTENT_TYPES = [
  "hooks",
  "script",
  "captions",
  "thumbnails",
  "ctas",
  "tweet-thread",
  "linkedin-post",
  "youtube-script",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export type TrendContent = {
  contentType: ContentType;
  title: string;
  /** List-style outputs (hooks, captions, thumbnails, ctas, tweet thread). */
  items?: string[];
  /** Long-form markdown outputs (script, linkedin post, youtube script). */
  body?: string;
  source: "heuristic" | "openrouter";
};

/* ------------------------------ Helpers ------------------------------ */

function isOpenRouterConfigured() {
  return Boolean(env.OPENROUTER_API_KEY?.trim() && env.OPENROUTER_MODEL?.trim());
}

function stripJsonFence(raw: string) {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  return fenced ?? trimmed;
}

function clamp(n: number, min = 0, max = 100) {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Core trend score:
 * 0.35*growth + 0.25*engagement + 0.20*searchGrowth + 0.10*crossPlatform + 0.10*novelty
 */
export function computeTrendScore(b: ScoreBreakdown) {
  return clamp(
    0.35 * b.growthRate +
      0.25 * b.engagementRate +
      0.2 * b.searchVolumeGrowth +
      0.1 * b.crossPlatformMentions +
      0.1 * b.novelty,
  );
}

function normalizeBreakdown(raw: Partial<ScoreBreakdown> | undefined): ScoreBreakdown {
  return {
    growthRate: clamp(raw?.growthRate ?? 0),
    engagementRate: clamp(raw?.engagementRate ?? 0),
    searchVolumeGrowth: clamp(raw?.searchVolumeGrowth ?? 0),
    crossPlatformMentions: clamp(raw?.crossPlatformMentions ?? 0),
    novelty: clamp(raw?.novelty ?? 0),
  };
}

async function fetchTrendSnippets(query: string) {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [] as string[];
    const data = (await res.json()) as {
      AbstractText?: string;
      RelatedTopics?: Array<{ Text?: string; Topics?: Array<{ Text?: string }> }>;
    };
    const out: string[] = [];
    if (data.AbstractText) out.push(data.AbstractText.slice(0, 400));
    for (const topic of data.RelatedTopics ?? []) {
      if (topic.Text) out.push(topic.Text.slice(0, 200));
      for (const sub of topic.Topics ?? []) {
        if (sub.Text) out.push(sub.Text.slice(0, 200));
      }
      if (out.length >= 6) break;
    }
    return out;
  } catch {
    return [];
  }
}

/* ------------------------------ Trend signals (intelligence-service) ------------------------------ */

export type TrendSignals = {
  niche: string;
  country: string;
  metrics: {
    totalMentions: number;
    recentMentions: number;
    priorMentions: number;
    velocityPct: number;
    interactionsVelocityPct: number;
    distinctPlatforms: number;
    searchVolumeGrowth: number | null;
  };
  platformDistribution: Array<{ platform: string; count: number; sharePct: number }>;
  hashtags: Array<{ tag: string; count: number; platforms: string[] }>;
  sounds: Array<{ name: string; count: number }>;
  topics: Array<{ term: string; count: number }>;
  risingSearches: string[];
  samples: Array<{ platform: string; text: string; url: string; engagement: number }>;
  sources: Array<{ id: string; label: string; ok: boolean; count: number }>;
};

function trendSignalsConfigured() {
  return Boolean(env.TREND_SIGNALS_URL?.trim());
}

/** Fetch measured trend signals from the intelligence-service. Null on failure / not configured. */
async function fetchTrendSignals(profile: RadarProfile): Promise<TrendSignals | null> {
  if (!trendSignalsConfigured()) return null;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const key = env.TREND_SIGNALS_API_KEY?.trim();
    if (key) headers.Authorization = `Bearer ${key}`;
    const res = await fetch(env.TREND_SIGNALS_URL!.trim(), {
      method: "POST",
      headers,
      body: JSON.stringify({
        niche: profile.niche,
        country: profile.country,
        keywords: profile.tags.slice(0, 6),
        windowDays: 14,
        limit: 30,
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw new Error(`trend signals HTTP ${res.status}`);
    const json = (await res.json()) as TrendSignals;
    if (!json?.metrics) return null;
    return json;
  } catch (err) {
    logger.warn("[viral trend radar] trend signals fetch failed", {
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

/** Map an intelligence-service source platform to a radar trend platform. */
function toTrendPlatform(source: string): (typeof TREND_PLATFORMS)[number] {
  switch (source) {
    case "tiktok":
      return "tiktok";
    case "instagram":
      return "instagram";
    case "youtube":
      return "youtube";
    case "x":
      return "x";
    case "reddit":
      return "reddit";
    case "threads":
      return "threads";
    case "news":
    case "web":
    case "wikipedia":
      return "google";
    default:
      return "multi";
  }
}

/** Derive a score breakdown from measured signals (with small per-item variance). */
function signalScoreBreakdown(signals: TrendSignals, weight: number): ScoreBreakdown {
  const m = signals.metrics;
  const fromPct = (p: number) => clamp(50 + p / 4);
  return normalizeBreakdown({
    growthRate: clamp(fromPct(m.velocityPct) + weight),
    engagementRate: clamp(fromPct(m.interactionsVelocityPct)),
    searchVolumeGrowth: clamp(m.searchVolumeGrowth ?? fromPct(m.velocityPct)),
    crossPlatformMentions: clamp(m.distinctPlatforms * 14),
    novelty: clamp(50 + m.velocityPct / 5 + weight),
  });
}

/**
 * Build grounded trend candidates from measured signals (real rising hashtags,
 * sounds, topics, and search queries). Used as the heuristic path when signals
 * are available, and passed to the AI as evidence.
 */
function buildSignalTrends(profile: RadarProfile, signals: TrendSignals): TrendItem[] {
  const region = profile.country;
  const niche = profile.niche;
  const out: Array<Omit<TrendItem, "score">> = [];
  const lifecycleFor = (vel: number): (typeof TREND_LIFECYCLES)[number] =>
    vel >= 80 ? "emerging" : vel >= 20 ? "rising" : vel >= 0 ? "peak" : "declining";
  const vel = signals.metrics.velocityPct;
  const growthPct = Math.max(0, vel);

  signals.hashtags.slice(0, 4).forEach((h, i) => {
    const platform = toTrendPlatform(h.platforms[0] ?? "multi");
    out.push({
      name: h.tag,
      platform,
      kind: "hashtag",
      headline: `${h.tag} is gaining traction in ${niche} (${h.count} recent mentions across ${h.platforms.length} platform${h.platforms.length > 1 ? "s" : ""}).`,
      region,
      lifecycle: lifecycleFor(vel),
      momentum: vel >= 60 ? "exploding" : "rising",
      scoreBreakdown: signalScoreBreakdown(signals, 8 - i * 2),
      velocity: clamp(50 + vel / 4),
      predictedLifespanDays: 12,
      competition: h.count > 8 ? "high" : h.count > 3 ? "medium" : "low",
      creatorFit: 80,
      audienceMatch: 76,
      growthPct,
      platformDistribution: h.platforms.map((p) => ({
        platform: toTrendPlatform(p),
        sharePct: Math.round(100 / h.platforms.length),
      })),
      hashtags: [h.tag],
      sounds: [],
      opportunity: `Create ${niche} content around ${h.tag} while it's still climbing on ${platform}.`,
      actionTip: "Use the tag in the first comment and on-screen text; post within 48h.",
      impact: h.count > 5 ? "high" : "medium",
    });
  });

  signals.sounds.slice(0, 2).forEach((s) => {
    out.push({
      name: s.name,
      platform: "tiktok",
      kind: "audio",
      headline: `Audio "${s.name}" is trending in ${niche} clips right now.`,
      region,
      lifecycle: lifecycleFor(vel),
      momentum: "rising",
      scoreBreakdown: signalScoreBreakdown(signals, 4),
      velocity: clamp(50 + vel / 4),
      predictedLifespanDays: 10,
      competition: "medium",
      creatorFit: 74,
      audienceMatch: 70,
      growthPct,
      platformDistribution: [
        { platform: "tiktok", sharePct: 70 },
        { platform: "instagram", sharePct: 30 },
      ],
      hashtags: [],
      sounds: [s.name],
      opportunity: `Use "${s.name}" on a ${niche} before/after or day-in-the-life clip.`,
      actionTip: "Sync the payoff to the beat drop for retention.",
      impact: "medium",
    });
  });

  const topicTerms = signals.topics.slice(0, 3).map((t) => t.term);
  if (topicTerms.length) {
    out.push({
      name: `${niche}: ${topicTerms.slice(0, 2).join(" / ")}`,
      platform: signals.platformDistribution[0] ? toTrendPlatform(signals.platformDistribution[0].platform) : "multi",
      kind: "topic",
      headline: `Conversation in ${niche} is clustering around ${topicTerms.join(", ")}.`,
      region,
      lifecycle: lifecycleFor(vel),
      momentum: vel >= 60 ? "exploding" : "rising",
      scoreBreakdown: signalScoreBreakdown(signals, 6),
      velocity: clamp(50 + vel / 4),
      predictedLifespanDays: 14,
      competition: "medium",
      creatorFit: 82,
      audienceMatch: 80,
      growthPct,
      platformDistribution: signals.platformDistribution.slice(0, 3).map((p) => ({
        platform: toTrendPlatform(p.platform),
        sharePct: p.sharePct,
      })),
      hashtags: signals.hashtags.slice(0, 2).map((h) => h.tag),
      sounds: [],
      opportunity: `Make a ${niche} explainer addressing "${topicTerms[0]}" — it's what people are actually discussing.`,
      actionTip: "Lead with the most-discussed angle; answer the top question directly.",
      impact: "high",
    });
  }

  signals.risingSearches.slice(0, 2).forEach((q) => {
    out.push({
      name: q,
      platform: "google",
      kind: "search",
      headline: `"${q}" is a rising search in ${region}.`,
      region,
      lifecycle: "emerging",
      momentum: "rising",
      scoreBreakdown: signalScoreBreakdown(signals, 2),
      velocity: clamp(50 + vel / 4),
      predictedLifespanDays: 7,
      competition: "low",
      creatorFit: 66,
      audienceMatch: 64,
      growthPct: Math.max(growthPct, 60),
      platformDistribution: [{ platform: "google", sharePct: 100 }],
      hashtags: [],
      sounds: [],
      opportunity: `Publish ${niche} content that answers "${q}" to ride the search spike.`,
      actionTip: "Match the searcher's intent in the title and first line.",
      impact: "medium",
    });
  });

  if (!out.length) return buildHeuristicTrends(profile);
  return out.map((t) => withScore(t)).sort((a, b) => b.score - a.score);
}

async function callOpenRouter(system: string, user: string, maxTokens = 1800) {
  const apiKey = env.OPENROUTER_API_KEY!.trim();
  const model = env.OPENROUTER_MODEL!.trim();
  const openrouter = new OpenRouter({ apiKey });
  const stream = await openrouter.chat.send({
    chatRequest: {
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      stream: true,
      maxTokens,
      temperature: 0.5,
    },
  });
  let text = "";
  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) text += content;
  }
  return text.trim();
}

/* ------------------------------ Profile builders ------------------------------ */

export async function buildRadarProfile(
  owner: RadarOwner,
  prefs: RadarPreferences = {},
): Promise<RadarProfile | null> {
  if (owner.kind === "creator") {
    const creator = await CreatorModel.findOne({ pub_id: owner.creatorId }).lean();
    if (!creator) return null;
    return {
      ownerKind: "creator",
      ownerId: creator.pub_id,
      userId: creator.userId,
      name: creator.name,
      niche: prefs.niche?.trim() || creator.niche?.trim() || creator.category?.trim() || "lifestyle",
      audience: prefs.audience?.trim() || creator.kit?.audience?.trim() || "18-34",
      country: prefs.country?.trim() || creator.country?.trim() || "Global",
      platform: prefs.platform?.trim() || creator.accounts?.[0]?.platform || "instagram",
      goal: prefs.goal?.trim() || "Followers",
      tags: (creator.tags ?? []).slice(0, 12),
      connectedPlatforms: (creator.accounts ?? []).map((a) => a.platform).filter(Boolean),
      followers: creator.stats?.totalAudience || creator.followers || 0,
    };
  }
  const brand = await BrandModel.findOne({ pub_id: owner.brandId }).lean();
  if (!brand) return null;
  return {
    ownerKind: "brand",
    ownerId: brand.pub_id,
    userId: brand.userId,
    name: brand.name,
    niche: prefs.niche?.trim() || brand.focusTags?.[0]?.trim() || brand.tagline?.trim() || "brand marketing",
    audience: prefs.audience?.trim() || "18-34",
    country: prefs.country?.trim() || brand.country?.trim() || "Global",
    platform: prefs.platform?.trim() || "instagram",
    goal: prefs.goal?.trim() || "Awareness",
    tags: (brand.focusTags ?? []).slice(0, 12),
    connectedPlatforms: [],
    followers: brand.stats?.creatorNetwork || 0,
  };
}

/* ------------------------------ Heuristic radar ------------------------------ */

function withScore(
  partial: Omit<TrendItem, "score" | "scoreBreakdown"> & { scoreBreakdown: ScoreBreakdown },
): TrendItem {
  const scoreBreakdown = normalizeBreakdown(partial.scoreBreakdown);
  return { ...partial, scoreBreakdown, score: computeTrendScore(scoreBreakdown) };
}

function buildHeuristicTrends(profile: RadarProfile): TrendItem[] {
  const region = profile.country;
  const niche = profile.niche;
  const nicheLower = niche.toLowerCase();
  const tag = niche.replace(/\s+/g, "").slice(0, 18).toLowerCase();
  const forBrand = profile.ownerKind === "brand";

  const raw: Array<Omit<TrendItem, "score">> = [
    {
      name: `${niche} micro-stories`,
      platform: "tiktok",
      kind: "topic",
      headline: `This ${nicheLower} topic is exploding in ${region}.`,
      region,
      lifecycle: "emerging",
      momentum: "exploding",
      scoreBreakdown: { growthRate: 92, engagementRate: 78, searchVolumeGrowth: 70, crossPlatformMentions: 55, novelty: 88 },
      velocity: 90,
      predictedLifespanDays: 9,
      competition: "low",
      creatorFit: 92,
      audienceMatch: 88,
      growthPct: 240,
      platformDistribution: [
        { platform: "tiktok", sharePct: 60 },
        { platform: "instagram", sharePct: 30 },
        { platform: "youtube", sharePct: 10 },
      ],
      hashtags: [`#${tag}`, `#${tag}story`, "#fyp"],
      sounds: [],
      opportunity: forBrand
        ? `Brief a creator to turn "${niche}" into a 3-part micro-story series tagged to ${region}.`
        : `Post a 3-part ${nicheLower} story series this week with the same hook and a ${region} location tag.`,
      actionTip: "Lead with the payoff in the first 1.5 seconds; keep each part under 20s.",
      impact: "high",
    },
    {
      name: "Lo-fi reveal audio",
      platform: "tiktok",
      kind: "audio",
      headline: "This audio trend is growing ~300% this week in Southeast Asia.",
      region: "Indonesia",
      lifecycle: "rising",
      momentum: "exploding",
      scoreBreakdown: { growthRate: 95, engagementRate: 72, searchVolumeGrowth: 40, crossPlatformMentions: 60, novelty: 80 },
      velocity: 86,
      predictedLifespanDays: 12,
      competition: "medium",
      creatorFit: 74,
      audienceMatch: 70,
      growthPct: 300,
      platformDistribution: [
        { platform: "tiktok", sharePct: 70 },
        { platform: "instagram", sharePct: 30 },
      ],
      hashtags: ["#lofi", "#reveal"],
      sounds: ["lo-fi reveal — sped up"],
      opportunity: `Use the trending sound on a before/after or day-in-the-life clip for ${niche}.`,
      actionTip: "Sync the reveal to the beat drop at ~7s for maximum retention.",
      impact: "high",
    },
    {
      name: "Educational carousels",
      platform: "instagram",
      kind: "format",
      headline: `Educational carousels in ${niche} are outperforming Reels for saves in ${region}.`,
      region,
      lifecycle: "rising",
      momentum: "rising",
      scoreBreakdown: { growthRate: 64, engagementRate: 82, searchVolumeGrowth: 45, crossPlatformMentions: 40, novelty: 55 },
      velocity: 62,
      predictedLifespanDays: 21,
      competition: "medium",
      creatorFit: 86,
      audienceMatch: 84,
      growthPct: 85,
      platformDistribution: [
        { platform: "instagram", sharePct: 80 },
        { platform: "x", sharePct: 20 },
      ],
      hashtags: [`#${tag}tips`, "#carousel"],
      sounds: [],
      opportunity: "Turn your best-performing tip into a 5-slide carousel with a strong CTA on the last slide.",
      actionTip: "Slide 1 = bold promise, slides 2-4 = steps, slide 5 = CTA.",
      impact: "medium",
    },
    {
      name: `#${tag}tok`,
      platform: "instagram",
      kind: "hashtag",
      headline: `Niche hashtag clusters are gaining traction among ${region} ${forBrand ? "brands" : "creators"}.`,
      region,
      lifecycle: "rising",
      momentum: "rising",
      scoreBreakdown: { growthRate: 70, engagementRate: 58, searchVolumeGrowth: 62, crossPlatformMentions: 48, novelty: 60 },
      velocity: 58,
      predictedLifespanDays: 18,
      competition: "low",
      creatorFit: 80,
      audienceMatch: 76,
      growthPct: 120,
      platformDistribution: [
        { platform: "instagram", sharePct: 55 },
        { platform: "tiktok", sharePct: 45 },
      ],
      hashtags: [`#${tag}tok`, `#${tag}`, "#trending"],
      sounds: [],
      opportunity: "Pair 1 broad tag + 2 niche tags; repeat on Stories with a poll sticker.",
      actionTip: "Rotate the niche tags weekly to avoid shadow-ban fatigue.",
      impact: "medium",
    },
    {
      name: "Honest review shorts",
      platform: "youtube",
      kind: "format",
      headline: "Under-60s honest review formats are rising for product-led accounts globally.",
      region: "Global",
      lifecycle: "peak",
      momentum: "peaking",
      scoreBreakdown: { growthRate: 48, engagementRate: 66, searchVolumeGrowth: 72, crossPlatformMentions: 70, novelty: 35 },
      velocity: 44,
      predictedLifespanDays: 30,
      competition: "high",
      creatorFit: 68,
      audienceMatch: 72,
      growthPct: 65,
      platformDistribution: [
        { platform: "youtube", sharePct: 50 },
        { platform: "tiktok", sharePct: 30 },
        { platform: "instagram", sharePct: 20 },
      ],
      hashtags: ["#honestreview", "#shorts"],
      sounds: [],
      opportunity: forBrand
        ? "Seed honest-review shorts with micro-creators to build trust at scale."
        : "Film a quick verdict video and link your store in the pinned comment.",
      actionTip: "Open with the verdict, then justify — don't bury the lede.",
      impact: "medium",
    },
    {
      name: `${niche} hot takes`,
      platform: "x",
      kind: "conversation",
      headline: `Conversation velocity around ${nicheLower} is climbing on X and Threads.`,
      region: "Global",
      lifecycle: "emerging",
      momentum: "rising",
      scoreBreakdown: { growthRate: 80, engagementRate: 60, searchVolumeGrowth: 55, crossPlatformMentions: 75, novelty: 78 },
      velocity: 76,
      predictedLifespanDays: 6,
      competition: "low",
      creatorFit: 72,
      audienceMatch: 68,
      growthPct: 150,
      platformDistribution: [
        { platform: "x", sharePct: 60 },
        { platform: "threads", sharePct: 40 },
      ],
      hashtags: [`#${tag}`],
      sounds: [],
      opportunity: "Post a contrarian-but-defensible take, then expand it into a thread.",
      actionTip: "Reply to your own first post within 10 minutes to seed the thread.",
      impact: "medium",
    },
  ];

  return raw.map((t) => withScore(t)).sort((a, b) => b.score - a.score);
}

function lifecycleCounts(trends: TrendItem[]) {
  return {
    emerging: trends.filter((t) => t.lifecycle === "emerging").length,
    rising: trends.filter((t) => t.lifecycle === "rising").length,
    peak: trends.filter((t) => t.lifecycle === "peak").length,
    declining: trends.filter((t) => t.lifecycle === "declining").length,
  };
}

/* ------------------------------ AI radar ------------------------------ */

const AiRadarSchema = z.object({
  summary: z.string().min(1).max(1200),
  scanNote: z.string().max(600).optional(),
  regionsWatched: z.array(z.string().max(80)).max(12).optional(),
  trends: z
    .array(
      z.object({
        name: z.string().min(1).max(160),
        platform: z.enum(TREND_PLATFORMS),
        kind: z.enum(TREND_KINDS),
        headline: z.string().min(1).max(280),
        region: z.string().max(80),
        lifecycle: z.enum(TREND_LIFECYCLES),
        momentum: z.enum(TREND_MOMENTUMS),
        scoreBreakdown: z
          .object({
            growthRate: z.number(),
            engagementRate: z.number(),
            searchVolumeGrowth: z.number(),
            crossPlatformMentions: z.number(),
            novelty: z.number(),
          })
          .optional(),
        velocity: z.number().min(0).max(100).optional(),
        predictedLifespanDays: z.number().min(0).max(120).optional(),
        competition: z.enum(["low", "medium", "high"]),
        creatorFit: z.number().min(0).max(100),
        audienceMatch: z.number().min(0).max(100),
        growthPct: z.number().min(0).max(9999).optional(),
        platformDistribution: z
          .array(z.object({ platform: z.enum(TREND_PLATFORMS), sharePct: z.number().min(0).max(100) }))
          .max(6)
          .optional(),
        hashtags: z.array(z.string().max(60)).max(8).optional(),
        sounds: z.array(z.string().max(120)).max(5).optional(),
        opportunity: z.string().max(600).optional(),
        actionTip: z.string().max(320).optional(),
        impact: z.enum(["low", "medium", "high"]),
      }),
    )
    .min(3)
    .max(12),
});

function aiTrendToItem(t: z.infer<typeof AiRadarSchema>["trends"][number]): TrendItem {
  const scoreBreakdown = normalizeBreakdown(t.scoreBreakdown);
  return {
    name: t.name,
    platform: t.platform,
    kind: t.kind,
    headline: t.headline,
    region: t.region,
    lifecycle: t.lifecycle,
    momentum: t.momentum,
    scoreBreakdown,
    score: computeTrendScore(scoreBreakdown),
    velocity: clamp(t.velocity ?? scoreBreakdown.growthRate),
    predictedLifespanDays: Math.round(t.predictedLifespanDays ?? 14),
    competition: t.competition,
    creatorFit: clamp(t.creatorFit),
    audienceMatch: clamp(t.audienceMatch),
    growthPct: t.growthPct,
    platformDistribution: t.platformDistribution ?? [{ platform: t.platform, sharePct: 100 }],
    hashtags: t.hashtags ?? [],
    sounds: t.sounds ?? [],
    opportunity: t.opportunity,
    actionTip: t.actionTip,
    impact: t.impact,
  };
}

const RADAR_SYSTEM = `You are the Viral Trend Radar engine for Bilva. You detect emerging social trends BEFORE they peak and turn them into actionable opportunities for a specific creator or brand.

Scan signals across short-form video (TikTok, Instagram Reels, YouTube Shorts: trending sounds, viral hashtags/formats, view velocity, engagement), text platforms (X, Reddit, Threads: mentions/hour, upvote growth, sentiment), and search intent (Google Trends/News: search spikes, regional growth).

Return JSON ONLY (no markdown):
{
  "summary": string (1-2 sentences, personalized to this owner),
  "scanNote": string (how you scanned; never claim real-time API access — say "signals suggest"),
  "regionsWatched": string[],
  "trends": Array<{
    "name": string,
    "platform": "tiktok"|"instagram"|"youtube"|"x"|"reddit"|"threads"|"google"|"multi",
    "kind": "topic"|"audio"|"hashtag"|"format"|"challenge"|"conversation"|"search",
    "headline": string (alert-style, e.g. "This topic is exploding in Indonesia."),
    "region": string,
    "lifecycle": "emerging"|"rising"|"peak"|"declining",
    "momentum": "rising"|"exploding"|"peaking"|"cooling",
    "scoreBreakdown": { "growthRate": 0-100, "engagementRate": 0-100, "searchVolumeGrowth": 0-100, "crossPlatformMentions": 0-100, "novelty": 0-100 },
    "velocity": 0-100,
    "predictedLifespanDays": number,
    "competition": "low"|"medium"|"high",
    "creatorFit": 0-100 (fit with this owner's niche/voice),
    "audienceMatch": 0-100 (fit with their target audience),
    "growthPct": number (week-over-week, 40-400 for hot trends),
    "platformDistribution": [{ "platform": ..., "sharePct": 0-100 }],
    "hashtags": string[],
    "sounds": string[] (for audio trends),
    "opportunity": string (concrete, e.g. "Create an 'Indian Startup Founder Action Figure' using the current template."),
    "actionTip": string,
    "impact": "low"|"medium"|"high"
  }>
}

Rules:
- Personalize HARD to the owner's niche, audience, country, platform, and goal. A fitness creator must NOT get a finance radar.
- If the user provides measured "signals" (real mention counts, velocity %, rising hashtags, sounds, topics, search-volume growth, and rising searches), you MUST GROUND every trend and its scoreBreakdown in those numbers: prefer the provided hashtags/sounds/topics/searches as trend names, set growthRate/searchVolumeGrowth/crossPlatformMentions from the signals, and do not invent metrics that contradict them.
- Include a mix of lifecycle stages; prioritize "emerging" and "rising" (best for creators).
- Include at least one audio trend and one topic trend when plausible; include the owner's country and Indonesia/SEA when relevant.
- Make opportunities specific and ready to act on, not generic.
- 5-9 trends.`;

/* ------------------------------ Public API ------------------------------ */

export async function generateViralTrendRadar(owner: RadarOwner, prefs: RadarPreferences = {}) {
  const profile = await buildRadarProfile(owner, prefs);
  if (!profile) return null;

  const end = new Date();
  const start = new Date(end.getTime() - 60 * 60 * 1000);
  const periodStart = start.toISOString();
  const periodEnd = end.toISOString();

  const signals = await fetchTrendSignals(profile);
  const hasSignals = Boolean(signals && signals.metrics.totalMentions > 0);
  const webQuery = `${profile.niche} trending ${profile.country} TikTok Instagram 2026`;
  const snippets = hasSignals ? [] : await fetchTrendSnippets(webQuery);

  let trends = hasSignals ? buildSignalTrends(profile, signals!) : buildHeuristicTrends(profile);
  let summary = hasSignals
    ? `Radar scan for ${profile.name}: tracked ${signals!.metrics.totalMentions} ${profile.niche} mentions across ${signals!.metrics.distinctPlatforms} platform(s) in ${profile.country}; momentum ${signals!.metrics.velocityPct >= 0 ? "+" : ""}${signals!.metrics.velocityPct}% vs the prior week.`
    : `Radar scan for ${profile.name}: ${profile.niche} signals are heating up in ${profile.country}, with short-form audio and topic velocity leading this hour.`;
  let scanNote: string | undefined = hasSignals
    ? `Live signals — ${
        signals!.sources.filter((s) => s.ok && s.count > 0).map((s) => s.label).join(", ") || "web + social"
      } via the intelligence gateway${signals!.metrics.searchVolumeGrowth != null ? " + Google Trends" : ""}.`
    : undefined;
  let regionsWatched = [profile.country, "Indonesia", "United States", "Global"].filter(
    (v, i, a) => a.indexOf(v) === i,
  );
  let source: "heuristic" | "openrouter" = "heuristic";

  if (isOpenRouterConfigured()) {
    const payload = {
      owner: {
        type: profile.ownerKind,
        name: profile.name,
        niche: profile.niche,
        audience: profile.audience,
        country: profile.country,
        preferredPlatform: profile.platform,
        goal: profile.goal,
        tags: profile.tags,
        connectedPlatforms: profile.connectedPlatforms,
        followers: profile.followers,
      },
      signals: hasSignals
        ? {
            metrics: signals!.metrics,
            platformDistribution: signals!.platformDistribution,
            hashtags: signals!.hashtags.slice(0, 12),
            sounds: signals!.sounds.slice(0, 6),
            topics: signals!.topics.slice(0, 15),
            risingSearches: signals!.risingSearches.slice(0, 10),
            samples: signals!.samples.slice(0, 8),
          }
        : undefined,
      webSnippets: snippets.slice(0, 8),
      scannedAt: periodEnd,
    };
    const user = `Generate a fresh hourly viral trend radar for this ${profile.ownerKind}.\n\nData:\n${JSON.stringify(payload).slice(0, 12000)}`;
    try {
      const raw = await callOpenRouter(RADAR_SYSTEM, user);
      const parsed = AiRadarSchema.safeParse(JSON.parse(stripJsonFence(raw)));
      if (parsed.success) {
        summary = parsed.data.summary;
        scanNote = hasSignals
          ? `Live signals + AI synthesis — grounded on ${signals!.metrics.totalMentions} mentions across ${signals!.metrics.distinctPlatforms} platform(s)${signals!.metrics.searchVolumeGrowth != null ? " and Google Trends" : ""}.`
          : parsed.data.scanNote ?? "AI scan across short-form video, text platforms, and search-intent signals.";
        regionsWatched = parsed.data.regionsWatched?.length ? parsed.data.regionsWatched : regionsWatched;
        trends = parsed.data.trends.map(aiTrendToItem).sort((a, b) => b.score - a.score);
        source = "openrouter";
      } else {
        logger.warn("[viral trend radar] OpenRouter JSON mismatch; using heuristic", {
          issues: parsed.error.issues.slice(0, 3).map((i) => i.message),
        });
      }
    } catch (err) {
      logger.warn("[viral trend radar] OpenRouter failed; using heuristic", {
        err: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const doc = await CreatorViralTrendModel.create({
    ownerKind: profile.ownerKind,
    ownerId: profile.ownerId,
    creatorId: profile.ownerKind === "creator" ? (await CreatorModel.findOne({ pub_id: profile.ownerId }).select("_id").lean())?._id : undefined,
    userId: profile.userId,
    periodStart,
    periodEnd,
    summary,
    scanNote,
    regionsWatched,
    preferences: {
      niche: profile.niche,
      audience: profile.audience,
      country: profile.country,
      platform: profile.platform,
      goal: profile.goal,
    },
    trends,
    source,
  });
  return doc.toObject();
}

export async function getLatestViralTrendRadar(owner: RadarOwner) {
  const ownerId = owner.kind === "creator" ? owner.creatorId : owner.brandId;
  return CreatorViralTrendModel.findOne({ ownerKind: owner.kind, ownerId }).sort({ generatedAt: -1 }).lean();
}

export async function getViralTrendHistory(owner: RadarOwner, limit = 8) {
  const ownerId = owner.kind === "creator" ? owner.creatorId : owner.brandId;
  return CreatorViralTrendModel.find({ ownerKind: owner.kind, ownerId })
    .sort({ generatedAt: -1 })
    .limit(limit)
    .lean();
}

export async function ensureFreshViralTrendRadar(owner: RadarOwner, maxAgeMs = 60 * 60 * 1000) {
  const latest = await getLatestViralTrendRadar(owner);
  const fresh = latest?.generatedAt && Date.now() - new Date(latest.generatedAt).getTime() < maxAgeMs;
  if (fresh) return latest;
  const generated = await generateViralTrendRadar(owner);
  return generated ?? latest;
}

export function radarLifecycleCounts(trends: TrendItem[]) {
  return lifecycleCounts(trends);
}

/* ------------------------------ Content generation ------------------------------ */

const CONTENT_LABEL: Record<ContentType, string> = {
  hooks: "Hooks",
  script: "Reel script",
  captions: "Captions",
  thumbnails: "Thumbnail ideas",
  ctas: "CTA suggestions",
  "tweet-thread": "Tweet thread",
  "linkedin-post": "LinkedIn post",
  "youtube-script": "YouTube script",
};

const LIST_TYPES: ContentType[] = ["hooks", "captions", "thumbnails", "ctas", "tweet-thread"];

const ContentListSchema = z.object({ items: z.array(z.string().min(1).max(600)).min(1).max(12) });
const ContentBodySchema = z.object({ body: z.string().min(1).max(6000) });

export type ContentTrendInput = {
  name: string;
  headline?: string;
  platform?: string;
  kind?: string;
  region?: string;
  opportunity?: string;
};

function heuristicContent(
  contentType: ContentType,
  trend: ContentTrendInput,
  profile: RadarProfile,
): TrendContent {
  const title = `${CONTENT_LABEL[contentType]} · ${trend.name}`;
  const niche = profile.niche;
  const name = trend.name;
  switch (contentType) {
    case "hooks":
      return {
        contentType,
        title,
        source: "heuristic",
        items: [
          `I tried the "${name}" trend as a ${niche} creator — here's what happened.`,
          `If ${niche} had a "${name}" moment, this is it.`,
          `Nobody in ${niche} is using "${name}" yet. Watch this.`,
          `POV: you jumped on "${name}" before everyone else.`,
          `The "${name}" trend, but make it ${niche}.`,
        ],
      };
    case "captions":
      return {
        contentType,
        title,
        source: "heuristic",
        items: [
          `Riding the ${name} wave 🌊 #${niche.replace(/\s+/g, "").toLowerCase()}`,
          `${name} but for ${niche} people. Save this for later 📌`,
          `Early to ${name} so you don't have to be 👀`,
          `This is your sign to try ${name} today.`,
          `Tag someone who needs to see this ${name} take.`,
        ],
      };
    case "thumbnails":
      return {
        contentType,
        title,
        source: "heuristic",
        items: [
          `Split-screen: "before vs after" applying ${name} to ${niche}.`,
          `Bold 3-word overlay ("${name.toUpperCase()}") on a high-contrast close-up.`,
          `Reaction face + arrow pointing at the ${name} result.`,
        ],
      };
    case "ctas":
      return {
        contentType,
        title,
        source: "heuristic",
        items: [
          `Follow for more ${niche} trends before they blow up.`,
          `Comment "${name.split(" ")[0].toUpperCase()}" and I'll send you the template.`,
        ],
      };
    case "tweet-thread":
      return {
        contentType,
        title,
        source: "heuristic",
        items: [
          `🧵 "${name}" is taking over ${trend.region ?? "feeds"} and most ${niche} accounts are sleeping on it. Here's how to use it:`,
          `1/ What it is: ${trend.headline ?? `${name} is trending right now.`}`,
          `2/ Why it works: it rewards early movers — low competition, high reach.`,
          `3/ Your move: ${trend.opportunity ?? `adapt ${name} to your ${niche} angle this week.`}`,
          `4/ Post within 48h while it's still emerging. Bookmark this 🔖`,
        ],
      };
    case "script":
      return {
        contentType,
        title,
        source: "heuristic",
        body: `**30-second Reel — "${name}"**\n\n- **0:00–0:03 Hook:** "${`I tried the ${name} trend as a ${niche} creator.`}"\n- **0:03–0:10 Setup:** Show the problem your audience has.\n- **0:10–0:22 Payoff:** Apply ${name} live; reveal the result.\n- **0:22–0:30 CTA:** "Follow for more ${niche} trends before they peak."\n\n_Tip:_ ${trend.opportunity ?? "Keep cuts under 2s and put captions on-screen."}`,
      };
    case "linkedin-post":
      return {
        contentType,
        title,
        source: "heuristic",
        body: `${name} is quietly becoming a big deal in ${niche}.\n\nHere's what I'm seeing:\n• ${trend.headline ?? `${name} is growing fast.`}\n• Early movers are getting outsized reach.\n• The window is short.\n\nMy take: ${trend.opportunity ?? `adapt ${name} to your ${niche} audience now, not next month.`}\n\nAre you testing this yet? 👇`,
      };
    case "youtube-script":
      return {
        contentType,
        title,
        source: "heuristic",
        body: `**YouTube Short — "${name}"**\n\n**Title:** I Tried the ${name} Trend (${niche} Edition)\n\n**Hook (0:00–0:05):** "Everyone's doing ${name} — but not like this."\n\n**Body (0:05–0:40):**\n1. Quickly explain ${name}.\n2. Apply it to a ${niche} scenario.\n3. Show the result + one surprising insight.\n\n**CTA (0:40–0:50):** "Subscribe — I catch these trends before they blow up."`,
      };
    default:
      return { contentType, title, source: "heuristic", items: [name] };
  }
}

export async function generateTrendContent(
  owner: RadarOwner,
  contentType: ContentType,
  trend: ContentTrendInput,
  prefs: RadarPreferences = {},
): Promise<TrendContent | null> {
  const profile = await buildRadarProfile(owner, prefs);
  if (!profile) return null;

  const fallback = heuristicContent(contentType, trend, profile);
  if (!isOpenRouterConfigured()) return fallback;

  const isList = LIST_TYPES.includes(contentType);
  const shape = isList
    ? `Return JSON ONLY: { "items": string[] } with ${
        contentType === "tweet-thread" ? "5-7 sequential tweets" : "4-6 distinct options"
      }.`
    : `Return JSON ONLY: { "body": string } containing a ready-to-use ${CONTENT_LABEL[contentType]} formatted with markdown (use timecodes/sections where relevant).`;

  const system = `You are a senior short-form content strategist for Bilva. Turn a trending opportunity into ready-to-publish ${CONTENT_LABEL[contentType]} tailored to the creator/brand. Be specific, punchy, and on-brand. ${shape}`;
  const user = JSON.stringify({
    contentType,
    owner: {
      type: profile.ownerKind,
      name: profile.name,
      niche: profile.niche,
      audience: profile.audience,
      country: profile.country,
      platform: profile.platform,
      goal: profile.goal,
    },
    trend,
  }).slice(0, 6000);

  try {
    const raw = await callOpenRouter(system, user, 1200);
    const json = JSON.parse(stripJsonFence(raw));
    if (isList) {
      const parsed = ContentListSchema.safeParse(json);
      if (parsed.success) return { contentType, title: fallback.title, items: parsed.data.items, source: "openrouter" };
    } else {
      const parsed = ContentBodySchema.safeParse(json);
      if (parsed.success) return { contentType, title: fallback.title, body: parsed.data.body, source: "openrouter" };
    }
    logger.warn("[trend content] OpenRouter shape mismatch; using heuristic", { contentType });
  } catch (err) {
    logger.warn("[trend content] OpenRouter failed; using heuristic", {
      err: err instanceof Error ? err.message : String(err),
    });
  }
  return fallback;
}

/* ------------------------------ Full trend playbook (influencers) ------------------------------ */

export type TrendPlaybook = {
  trendName: string;
  contentOpportunities: string[];
  contentAngles: string[];
  hooks: string[];
  script: string;
  captions: string[];
  postingRecommendations: string[];
  source: "heuristic" | "openrouter";
};

const PlaybookSchema = z.object({
  contentOpportunities: z.array(z.string().min(1).max(500)).min(2).max(6),
  contentAngles: z.array(z.string().min(1).max(400)).min(3).max(6),
  hooks: z.array(z.string().min(1).max(320)).min(4).max(8),
  script: z.string().min(1).max(6000),
  captions: z.array(z.string().min(1).max(500)).min(4).max(8),
  postingRecommendations: z.array(z.string().min(1).max(400)).min(4).max(10),
});

type PlaybookTrendInput = ContentTrendInput & {
  actionTip?: string;
  hashtags?: string[];
};

function heuristicPlaybook(trend: PlaybookTrendInput, profile: RadarProfile): TrendPlaybook {
  const hooks = heuristicContent("hooks", trend, profile).items ?? [];
  const captions = heuristicContent("captions", trend, profile).items ?? [];
  const script = heuristicContent("script", trend, profile).body ?? "";
  const niche = profile.niche;
  const name = trend.name;
  const platform = trend.platform ?? profile.platform;

  const contentOpportunities = [
    trend.opportunity ?? `Ride "${name}" while competition is still ${trend.headline ? "low" : "manageable"} in ${trend.region ?? profile.country}.`,
    trend.headline ? `Lead with: ${trend.headline}` : `Position yourself as the ${niche} creator who explained ${name} first.`,
    `Repurpose one hero clip into Stories, Reels, and a carousel — same hook, three formats.`,
  ].filter((v, i, a) => a.indexOf(v) === i);

  const contentAngles = [
    `"${name}" for beginners in ${niche}`,
    `Contrarian ${niche} take on ${name}`,
    `Day-in-the-life using ${name} in ${profile.country}`,
    `Myth vs reality: is ${name} worth it for ${profile.audience}?`,
  ];

  const postingRecommendations = [
    `Best window: post within 24–48h while lifecycle is still early; ${platform} rewards velocity.`,
    `Use ${trend.hashtags?.length ? trend.hashtags.slice(0, 3).join(" ") : `1 broad + 2 ${niche} tags`} — repeat in Stories with a poll.`,
    `Pin your top comment with a CTA aligned to your goal: ${profile.goal}.`,
    `Post when your audience is active (test Tue/Thu 6–9pm local); reply to first 10 comments in 30 min.`,
    trend.actionTip ? trend.actionTip : `Keep the first 1.5s visual-only; add on-screen captions for silent viewers.`,
    `Cross-post a trimmed version to ${platform === "tiktok" ? "Instagram Reels" : "TikTok"} with the same hook.`,
  ];

  return {
    trendName: name,
    contentOpportunities,
    contentAngles,
    hooks,
    script,
    captions,
    postingRecommendations,
    source: "heuristic",
  };
}

export async function generateTrendPlaybook(
  owner: RadarOwner,
  trend: PlaybookTrendInput,
  prefs: RadarPreferences = {},
): Promise<TrendPlaybook | null> {
  const profile = await buildRadarProfile(owner, prefs);
  if (!profile) return null;

  const fallback = heuristicPlaybook(trend, profile);
  if (!isOpenRouterConfigured()) return fallback;

  const system = `You are a senior creator content strategist on Bilva. Turn one viral trend into a complete content playbook for an influencer.

Return JSON ONLY (no markdown wrapper):
{
  "contentOpportunities": string[] (3-5 concrete ways to capitalize on this trend NOW),
  "contentAngles": string[] (4-6 distinct creative angles tailored to their niche),
  "hooks": string[] (5-7 scroll-stopping opening lines for short video),
  "script": string (30-45s reel script with timecodes, markdown ok),
  "captions": string[] (5-6 post captions with light emoji),
  "postingRecommendations": string[] (5-8 specific posting tips: timing, hashtags, format, engagement, platform)
}

Be specific to the trend, niche, audience, country, platform, and goal. Reference competition/fit when provided.`;

  const user = JSON.stringify({
    owner: {
      type: profile.ownerKind,
      name: profile.name,
      niche: profile.niche,
      audience: profile.audience,
      country: profile.country,
      platform: profile.platform,
      goal: profile.goal,
    },
    trend,
  }).slice(0, 8000);

  try {
    const raw = await callOpenRouter(system, user, 2200);
    const parsed = PlaybookSchema.safeParse(JSON.parse(stripJsonFence(raw)));
    if (parsed.success) {
      return { trendName: trend.name, ...parsed.data, source: "openrouter" };
    }
    logger.warn("[trend playbook] OpenRouter JSON mismatch; using heuristic");
  } catch (err) {
    logger.warn("[trend playbook] OpenRouter failed; using heuristic", {
      err: err instanceof Error ? err.message : String(err),
    });
  }
  return fallback;
}
