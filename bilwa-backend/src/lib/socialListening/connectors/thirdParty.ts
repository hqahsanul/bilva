import { env } from "../../config/env.js";
import { logger } from "../../logger/index.js";
import type { Connector, ConnectorContext, Mention, MentionSource } from "../types.js";
import { clampInt, extractHashtags, isoDay, mentionId, seededRandom, timedFetch } from "../util.js";

/**
 * Tier 1 — your 3rd-party providers. Each connector calls a configured HTTP
 * endpoint if URL + API key are present; otherwise (and when
 * SOCIAL_LISTENING_USE_DUMMY=true) it returns realistic dummy reference data so
 * the dashboard is fully populated during development.
 *
 * The real-call adapter assumes a generic JSON contract:
 *   POST <url>  { query, keywords, limit, sinceDays }
 *   Authorization: Bearer <key>
 *   → { mentions: Array<{ source, url, author, authorFollowers, title, text,
 *                         publishedAt, likes, comments, shares, views, reach, hashtags, region }> }
 * Adjust `mapProviderMention` to match each provider's actual schema.
 */

type RawProviderMention = {
  source?: string;
  url?: string;
  author?: string;
  authorFollowers?: number;
  title?: string;
  text?: string;
  content?: string;
  publishedAt?: string;
  created_at?: string;
  likes?: number;
  comments?: number;
  shares?: number;
  views?: number;
  reach?: number;
  hashtags?: string[];
  region?: string;
};

const VALID_SOURCES: MentionSource[] = ["x", "tiktok", "instagram", "reddit", "news", "web", "provider"];

function mapProviderMention(raw: RawProviderMention, fallbackSource: MentionSource, label: string): Mention | null {
  const text = (raw.text ?? raw.content ?? raw.title ?? "").trim();
  if (!text) return null;
  const source = (VALID_SOURCES.includes(raw.source as MentionSource) ? raw.source : fallbackSource) as MentionSource;
  const likes = clampInt(raw.likes);
  const comments = clampInt(raw.comments);
  const shares = clampInt(raw.shares);
  const views = clampInt(raw.views);
  const reach = clampInt(raw.reach) || views || likes * 25 + comments * 40 + shares * 60 + 100;
  return {
    id: mentionId(),
    source,
    sourceLabel: label,
    url: raw.url ?? "",
    author: raw.author,
    authorFollowers: clampInt(raw.authorFollowers),
    title: raw.title,
    text: text.slice(0, 800),
    publishedAt: raw.publishedAt ?? raw.created_at ?? new Date().toISOString(),
    metrics: { likes, comments, shares, views },
    estimatedReach: reach,
    hashtags: raw.hashtags?.length ? raw.hashtags.slice(0, 8) : extractHashtags(text),
    region: raw.region,
  };
}

async function callProvider(
  url: string,
  key: string,
  ctx: ConnectorContext,
  fallbackSource: MentionSource,
  label: string,
): Promise<Mention[]> {
  const res = await timedFetch(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        query: ctx.query,
        keywords: ctx.keywords,
        limit: ctx.limit,
        sinceDays: ctx.sinceDays,
      }),
    },
    12000,
  );
  if (!res.ok) throw new Error(`provider ${label} HTTP ${res.status}`);
  const json = (await res.json()) as { mentions?: RawProviderMention[]; data?: RawProviderMention[] };
  const rows = json.mentions ?? json.data ?? [];
  return rows.map((r) => mapProviderMention(r, fallbackSource, label)).filter((m): m is Mention => Boolean(m));
}

/* ------------------------------ Dummy reference ------------------------------ */

const DUMMY_TEMPLATES: Record<string, { sources: MentionSource[]; samples: (q: string) => string[] }> = {
  provider: {
    sources: ["x", "instagram", "tiktok"],
    samples: (q) => [
      `Just discovered ${q} and honestly the quality is amazing 😍`,
      `Is ${q} worth the hype? My honest review after 2 weeks.`,
      `${q} customer support was super slow this week, kind of disappointing.`,
      `Loving the new ${q} drop, the design is stunning #${q.replace(/\s+/g, "").toLowerCase()}`,
      `Not sure about ${q} pricing, feels a bit overpriced tbh.`,
      `${q} keeps showing up on my fyp, everyone's talking about it`,
      `Switched to ${q} and never looking back, fantastic experience`,
      `${q} collab with creators is genius marketing`,
    ],
  },
  scraper_one: {
    sources: ["web", "news"],
    samples: (q) => [
      `${q} announces expansion as demand grows across the region`,
      `Why ${q} is winning over a younger audience — industry analysis`,
      `${q} faces criticism over recent policy change, users react`,
      `The rise of ${q}: a deep dive into the brand's strategy`,
      `${q} partners with local creators in new campaign`,
      `Review roundup: what people really think about ${q}`,
    ],
  },
  scraper_two: {
    sources: ["tiktok", "instagram"],
    samples: (q) => [
      `POV: you finally tried ${q} 🎯 #${q.replace(/\s+/g, "").toLowerCase()}`,
      `${q} haul! rating everything 1-10 ⭐`,
      `3 reasons ${q} is trending right now`,
      `Honest ${q} unboxing — is it worth it?`,
      `${q} but make it aesthetic ✨`,
      `Trying the viral ${q} challenge 🔥`,
    ],
  },
};

function dummyMentions(providerKey: string, label: string, ctx: ConnectorContext): Mention[] {
  const tpl = DUMMY_TEMPLATES[providerKey];
  if (!tpl) return [];
  const rng = seededRandom(`${providerKey}:${ctx.query}`);
  const samples = tpl.samples(ctx.brandName || ctx.query);
  const count = Math.min(ctx.limit, samples.length);
  const now = Date.now();
  const out: Mention[] = [];
  for (let i = 0; i < count; i++) {
    const text = samples[i];
    const source = tpl.sources[i % tpl.sources.length];
    const ageDays = Math.floor(rng() * ctx.sinceDays);
    const likes = Math.round(rng() * 4000);
    const comments = Math.round(rng() * 600);
    const shares = Math.round(rng() * 300);
    const views = source === "tiktok" || source === "instagram" ? Math.round(rng() * 120000 + 2000) : 0;
    const followers = Math.round(rng() * 200000 + 500);
    out.push({
      id: mentionId(),
      source,
      sourceLabel: label,
      url: `https://example.com/${providerKey}/${isoDay(new Date(now - ageDays * 864e5))}/${i}`,
      author: `@user_${Math.round(rng() * 9999)}`,
      authorFollowers: followers,
      text,
      publishedAt: new Date(now - ageDays * 864e5 - Math.floor(rng() * 864e5)).toISOString(),
      metrics: { likes, comments, shares, views },
      estimatedReach: views || Math.round(followers * 0.15 + likes * 20 + 200),
      hashtags: extractHashtags(text),
    });
  }
  return out;
}

/* ------------------------------ Connector factory ------------------------------ */

function makeProviderConnector(opts: {
  id: string;
  label: string;
  dummyKey: string;
  fallbackSource: MentionSource;
  url?: string;
  apiKey?: string;
}): Connector {
  let live = false;
  const configured = () => Boolean(opts.url?.trim() && opts.apiKey?.trim());
  return {
    id: opts.id,
    label: opts.label,
    tier: 1,
    isLive: () => live,
    enabled: () => configured() || env.SOCIAL_LISTENING_USE_DUMMY,
    fetchMentions: async (ctx) => {
      live = false;
      if (configured()) {
        try {
          const mentions = await callProvider(opts.url!.trim(), opts.apiKey!.trim(), ctx, opts.fallbackSource, opts.label);
          live = true;
          return mentions;
        } catch (err) {
          logger.warn(`[listening] ${opts.id} provider failed`, {
            err: err instanceof Error ? err.message : String(err),
          });
          if (!env.SOCIAL_LISTENING_USE_DUMMY) return [];
        }
      }
      return env.SOCIAL_LISTENING_USE_DUMMY ? dummyMentions(opts.dummyKey, `${opts.label} (sample)`, ctx) : [];
    },
  };
}

export function buildThirdPartyConnectors(): Connector[] {
  return [
    makeProviderConnector({
      id: "social_provider",
      label: "Social Provider",
      dummyKey: "provider",
      fallbackSource: "provider",
      url: env.SOCIAL_PROVIDER_URL,
      apiKey: env.SOCIAL_PROVIDER_API_KEY,
    }),
    makeProviderConnector({
      id: "scraper_one",
      label: "Web Scraper",
      dummyKey: "scraper_one",
      fallbackSource: "web",
      url: env.SCRAPER_ONE_URL,
      apiKey: env.SCRAPER_ONE_API_KEY,
    }),
    makeProviderConnector({
      id: "scraper_two",
      label: "Social Scraper",
      dummyKey: "scraper_two",
      fallbackSource: "tiktok",
      url: env.SCRAPER_TWO_URL,
      apiKey: env.SCRAPER_TWO_API_KEY,
    }),
  ];
}
