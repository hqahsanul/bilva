import { z } from "zod";
import { OpenRouter } from "@openrouter/sdk";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { BrandModel } from "../models/brand.model.js";
import {
  SocialListeningSnapshotModel,
  type SocialListeningSnapshot,
} from "../models/social-listening-snapshot.model.js";
import { aggregateMentions, filterMentions, type AggregateResult, type MentionFilters } from "./aggregate.js";
import { allConnectors } from "./connectors/index.js";
import { applySentiment } from "./sentiment.js";
import { normalizeStoredSnapshot } from "./normalizeSnapshot.js";
import { computeInfluence } from "./util.js";
import type { Mention } from "./types.js";
import {
  getBrandListeningTracks,
  getListeningTrack,
  type ListeningTrack,
} from "./tracks.js";

const SINCE_DAYS = 14;
const PER_CONNECTOR_LIMIT = 20;
const FRESH_MS = 60 * 60 * 1000;

async function resolveBrandOid(brandPubId: string) {
  const brand = await BrandModel.findOne({ pub_id: brandPubId }).select("_id").lean();
  return brand?._id ?? null;
}

export type ListeningOptions = {
  trackId?: string;
  topic?: string;
  keywords?: string;
  competitors?: string[];
  forceRefresh?: boolean;
};

function normalizeQuery(parts: string[]) {
  return parts.map((p) => p.trim()).filter(Boolean).join(" ").slice(0, 200);
}

function isOpenRouterConfigured() {
  return Boolean(env.OPENROUTER_API_KEY?.trim() && env.OPENROUTER_MODEL?.trim());
}

function stripJsonFence(raw: string) {
  const trimmed = raw.trim();
  return trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim() ?? trimmed;
}

const AiSummarySchema = z.object({
  summary: z.string().min(1).max(4000),
  suggestions: z.array(z.string().max(400)).max(8).optional(),
  keyTopics: z.array(z.string().max(60)).max(12).optional(),
});

async function aiNarrative(input: unknown) {
  if (!isOpenRouterConfigured()) return null;
  try {
    const openrouter = new OpenRouter({ apiKey: env.OPENROUTER_API_KEY!.trim() });
    const stream = await openrouter.chat.send({
      chatRequest: {
        model: env.OPENROUTER_MODEL!.trim(),
        messages: [
          {
            role: "system",
            content:
              "You are a social-listening analyst (like Brand24). Given aggregated mention metrics and sample mentions, return JSON ONLY: { \"summary\": string (3-5 sentences on volume, sentiment, share of voice, notable spikes), \"suggestions\": string[] (5 concrete PR/marketing actions), \"keyTopics\": string[] (main conversation themes) }. Be specific and reference the numbers.",
          },
          { role: "user", content: JSON.stringify(input).slice(0, 12000) },
        ],
        stream: true,
        maxTokens: 1200,
        temperature: 0.4,
      },
    });
    let text = "";
    for await (const chunk of stream) {
      const c = chunk.choices[0]?.delta?.content;
      if (c) text += c;
    }
    const parsed = AiSummarySchema.safeParse(JSON.parse(stripJsonFence(text)));
    return parsed.success ? parsed.data : null;
  } catch (err) {
    logger.warn("[listening] AI narrative failed", { err: err instanceof Error ? err.message : String(err) });
    return null;
  }
}

function heuristicNarrative(
  brandName: string,
  agg: ReturnType<typeof aggregateMentions>,
  query: string,
): { summary: string; suggestions: string[]; keyTopics: string[] } {
  const sov = agg.shareOfVoice[0];
  const topSource = agg.sourceBreakdown[0];
  const summary = `Tracked ${agg.totals.mentions} mentions of “${query}” over ${SINCE_DAYS} days reaching ~${agg.totals.reach.toLocaleString()} people. Sentiment is ${agg.sentimentLabel} (${agg.totals.positivePct}% positive).${
    topSource ? ` ${topSource.name} drove the most volume.` : ""
  }${sov ? ` Share of voice: ${sov.name} leads at ${sov.pct}%.` : ""}${
    agg.spikes.length ? ` ${agg.spikes.length} mention spike(s) detected.` : ""
  }`;
  const suggestions = [
    agg.totals.positivePct < 50
      ? "Address recurring negative themes publicly and update FAQs/landing copy."
      : "Amplify positive mentions — repost top authors and add them to UGC campaigns.",
    agg.topAuthors[0]
      ? `Reach out to ${agg.topAuthors[0].name} (top voice) for a partnership or sponsored collab.`
      : "Recruit micro-creators in your niche to seed authentic mentions.",
    topSource ? `Double down on ${topSource.name}, your highest-volume channel.` : "Diversify channels to widen reach.",
    agg.hashtags[0] ? `Lean into ${agg.hashtags[0].name} in campaign briefs.` : "Define a branded hashtag to consolidate conversation.",
    "Refresh this listening report weekly and after launches to catch sentiment shifts early.",
  ];
  return { summary, suggestions, keyTopics: agg.wordCloud.slice(0, 8).map((w) => w.term) };
}

export async function getLatestListeningSnapshot(brandPubId: string, trackId: string) {
  const brandOid = await resolveBrandOid(brandPubId);
  if (!brandOid) return null;
  const doc = await SocialListeningSnapshotModel.findOne({ brandId: brandOid, trackId }).sort({ generatedAt: -1 }).lean();
  return normalizeStoredSnapshot(doc as SocialListeningSnapshot | null);
}

export async function getListeningSnapshotsByTrack(brandId: string) {
  const tracks = await getBrandListeningTracks(brandId);
  const snapshots = await Promise.all(
    tracks.map(async (t) => {
      const snap = await getLatestListeningSnapshot(brandId, t.id);
      return [t.id, snap] as const;
    }),
  );
  return Object.fromEntries(snapshots);
}

export async function ensureFreshListeningSnapshot(brandId: string, trackId: string, maxAgeMs = FRESH_MS) {
  const latest = await getLatestListeningSnapshot(brandId, trackId);
  const fresh = latest?.generatedAt && Date.now() - new Date(latest.generatedAt).getTime() < maxAgeMs;
  if (fresh) return latest;
  return generateListeningSnapshot(brandId, { trackId });
}

export async function generateListeningSnapshot(brandPubId: string, opts: ListeningOptions) {
  const brand = await BrandModel.findOne({ pub_id: brandPubId }).lean();
  if (!brand) return null;
  const brandOid = brand._id;

  let track: ListeningTrack | null = null;
  if (opts.trackId) {
    track = await getListeningTrack(brandPubId, opts.trackId);
    if (!track) return null;
  } else {
    const tracks = await getBrandListeningTracks(brandPubId);
    track = tracks[0] ?? null;
    if (!track) return null;
  }

  const topic = opts.topic ?? track.topic;
  const keywordsStr = opts.keywords ?? track.keywords;
  const competitors = (opts.competitors ?? track.competitors ?? []).map((c) => c.trim()).filter(Boolean).slice(0, 5);

  const query = normalizeQuery([topic ?? "", keywordsStr ?? "", brand.name]);
  const keywords = [brand.name, ...(keywordsStr?.split(/[,\s]+/) ?? []), ...(brand.focusTags ?? [])]
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 8);

  if (!opts.forceRefresh) {
    const latest = await getLatestListeningSnapshot(brandPubId, track.id);
    if (latest && latest.query === query && latest.generatedAt && Date.now() - new Date(latest.generatedAt).getTime() < FRESH_MS) {
      return latest;
    }
  }

  const ctx = { query, keywords, brandName: brand.name, limit: PER_CONNECTOR_LIMIT, sinceDays: SINCE_DAYS };
  const connectors = allConnectors().filter((c) => c.enabled());

  const settled = await Promise.allSettled(connectors.map((c) => c.fetchMentions(ctx)));
  const mentions: Mention[] = [];
  const sourcesUsed: Array<{ id: string; label: string; live: boolean; count: number }> = [];
  settled.forEach((r, i) => {
    const c = connectors[i];
    const rows = r.status === "fulfilled" ? r.value : [];
    if (r.status === "rejected") {
      logger.warn("[listening] connector rejected", { id: c.id });
    }
    if (rows.length) mentions.push(...rows);
    sourcesUsed.push({ id: c.id, label: c.label, live: c.isLive(), count: rows.length });
  });

  applySentiment(mentions);
  for (const m of mentions) m.influence = computeInfluence(m.estimatedReach, m.authorFollowers);
  const agg = aggregateMentions(mentions, { brandName: brand.name, competitors, sinceDays: SINCE_DAYS });

  const ai = await aiNarrative({
    brand: brand.name,
    query,
    competitors,
    totals: agg.totals,
    sentiment: { score: agg.sentimentScore, label: agg.sentimentLabel, breakdown: agg.sentimentBreakdown },
    sourceBreakdown: agg.sourceBreakdown,
    shareOfVoice: agg.shareOfVoice,
    topHashtags: agg.hashtags.slice(0, 8),
    spikes: agg.spikes,
    sampleMentions: agg.topMentions.map((m) => ({
      source: m.sourceLabel,
      text: m.text.slice(0, 240),
      sentiment: m.sentimentLabel,
      reach: m.estimatedReach,
    })),
  });

  const narrative = ai ?? heuristicNarrative(brand.name, agg, query);
  const source: "heuristic" | "openrouter" = ai ? "openrouter" : "heuristic";

  const end = new Date();
  const start = new Date(end.getTime() - SINCE_DAYS * 864e5);
  const expiresAt = new Date(Date.now() + FRESH_MS);

  const doc = await SocialListeningSnapshotModel.create({
    brandId: brandOid,
    trackId: track.id,
    query,
    keywords,
    competitors,
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    sourcesUsed,
    ...aggregateToDoc(agg),
    mentions: mentions.slice(0, MENTION_STORE_CAP).map(serializeMention),
    appliedFilters: { sources: [], sentiment: [], minInfluence: 0 },
    summary: narrative.summary,
    suggestions: narrative.suggestions ?? [],
    keyTopics: narrative.keyTopics ?? [],
    source,
    expiresAt,
  });

  return doc.toObject();
}

const MENTION_STORE_CAP = 250;

function serializeMention(m: Mention) {
  return {
    id: m.id,
    source: m.source,
    sourceLabel: m.sourceLabel,
    url: m.url,
    author: m.author,
    authorFollowers: m.authorFollowers ?? 0,
    title: m.title,
    text: m.text.slice(0, 600),
    publishedAt: m.publishedAt,
    estimatedReach: m.estimatedReach,
    hashtags: m.hashtags ?? [],
    sentimentLabel: m.sentimentLabel ?? "neutral",
    sentimentScore: m.sentimentScore ?? 0,
    influence: m.influence ?? computeInfluence(m.estimatedReach, m.authorFollowers),
    metrics: {
      likes: m.metrics?.likes ?? 0,
      comments: m.metrics?.comments ?? 0,
      shares: m.metrics?.shares ?? 0,
      views: m.metrics?.views ?? 0,
      upvotes: m.metrics?.upvotes ?? 0,
    },
  };
}

/** Maps every aggregate output field onto the snapshot document shape. */
function aggregateToDoc(agg: AggregateResult) {
  return {
    totals: agg.totals,
    overview: agg.overview,
    deltas: agg.deltas,
    sentimentScore: agg.sentimentScore,
    sentimentLabel: agg.sentimentLabel,
    volumeTimeline: agg.volumeTimeline,
    sentimentTimeline: agg.sentimentTimeline,
    sentimentBreakdown: agg.sentimentBreakdown,
    sourceBreakdown: agg.sourceBreakdown,
    mentionsByCategory: agg.mentionsByCategory,
    sentimentByCategory: agg.sentimentByCategory,
    activeSites: agg.activeSites,
    hotHours: agg.hotHours,
    emotionsShare: agg.emotionsShare,
    shareOfVoice: agg.shareOfVoice,
    topMentions: agg.topMentions.map((m) => ({
      id: m.id,
      source: m.source,
      sourceLabel: m.sourceLabel,
      url: m.url,
      author: m.author,
      title: m.title,
      text: m.text.slice(0, 1000),
      publishedAt: m.publishedAt,
      estimatedReach: m.estimatedReach,
      sentimentLabel: m.sentimentLabel ?? "neutral",
      sentimentScore: m.sentimentScore ?? 0,
    })),
    topAuthors: agg.topAuthors,
    hashtags: agg.hashtags,
    wordCloud: agg.wordCloud,
    spikes: agg.spikes,
  };
}

/**
 * Re-aggregate a track's stored mentions with interactive filters (source category,
 * sentiment, min influence). Does NOT hit any connector or persist — fast view-only.
 */
export async function viewListeningSnapshot(brandId: string, trackId: string, filters: MentionFilters) {
  const latest = await getLatestListeningSnapshot(brandId, trackId);
  if (!latest) return null;

  const stored = (latest.mentions ?? []) as Array<ReturnType<typeof serializeMention>>;
  const mentions: Mention[] = stored.map((m) => ({
    id: m.id,
    source: m.source as Mention["source"],
    sourceLabel: m.sourceLabel ?? m.source,
    url: m.url ?? "",
    author: m.author ?? undefined,
    authorFollowers: m.authorFollowers ?? 0,
    title: m.title ?? undefined,
    text: m.text ?? "",
    publishedAt: m.publishedAt ?? new Date().toISOString(),
    metrics: {
      likes: m.metrics?.likes ?? 0,
      comments: m.metrics?.comments ?? 0,
      shares: m.metrics?.shares ?? 0,
      views: m.metrics?.views ?? 0,
      upvotes: m.metrics?.upvotes ?? 0,
    },
    estimatedReach: m.estimatedReach ?? 0,
    hashtags: m.hashtags ?? [],
    sentimentLabel: m.sentimentLabel as Mention["sentimentLabel"],
    sentimentScore: m.sentimentScore ?? 0,
    influence: m.influence ?? 0,
  }));

  const filtered = filterMentions(mentions, filters);
  const agg = aggregateMentions(filtered, {
    brandName: latest.query ?? "",
    competitors: latest.competitors ?? [],
    sinceDays: SINCE_DAYS,
  });

  // Return a snapshot-shaped object reusing the stored narrative/meta (not persisted).
  return {
    ...latest,
    ...aggregateToDoc(agg),
    appliedFilters: {
      sources: filters.sources ?? [],
      sentiment: filters.sentiment ?? [],
      minInfluence: filters.minInfluence ?? 0,
    },
  };
}
