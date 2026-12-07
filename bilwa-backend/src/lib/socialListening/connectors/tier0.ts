import { env } from "../../config/env.js";
import { logger } from "../../logger/index.js";
import type { Connector, ConnectorContext, Mention } from "../types.js";
import { clampInt, extractHashtags, mentionId, timedFetch } from "../util.js";

/* --------------------------------- Reddit --------------------------------- */
// Free, no key required. Public search JSON endpoint.

type RedditChild = {
  data?: {
    title?: string;
    selftext?: string;
    author?: string;
    permalink?: string;
    ups?: number;
    num_comments?: number;
    created_utc?: number;
    subreddit_subscribers?: number;
  };
};

let redditLive = false;

async function fetchReddit(ctx: ConnectorContext): Promise<Mention[]> {
  redditLive = false;
  try {
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(ctx.query)}&sort=new&limit=${Math.min(
      ctx.limit,
      25,
    )}&t=month`;
    const res = await timedFetch(url, { headers: { "User-Agent": "Bilva-Listening/1.0" } });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { children?: RedditChild[] } };
    const children = json.data?.children ?? [];
    redditLive = true;
    return children
      .map((c) => c.data)
      .filter((d): d is NonNullable<RedditChild["data"]> => Boolean(d?.title))
      .map((d) => {
        const upvotes = clampInt(d.ups);
        const comments = clampInt(d.num_comments);
        const text = `${d.title ?? ""} ${d.selftext ?? ""}`.trim().slice(0, 800);
        return {
          id: mentionId(),
          source: "reddit",
          sourceLabel: "Reddit",
          url: d.permalink ? `https://www.reddit.com${d.permalink}` : "https://www.reddit.com",
          author: d.author,
          authorFollowers: clampInt(d.subreddit_subscribers),
          title: d.title,
          text,
          publishedAt: new Date((d.created_utc ?? Date.now() / 1000) * 1000).toISOString(),
          metrics: { upvotes, comments },
          estimatedReach: Math.round(upvotes * 12 + comments * 25 + 50),
          hashtags: extractHashtags(text),
          lang: "en",
        } satisfies Mention;
      });
  } catch (err) {
    logger.warn("[listening] reddit failed", { err: err instanceof Error ? err.message : String(err) });
    return [];
  }
}

export const redditConnector: Connector = {
  id: "reddit",
  label: "Reddit",
  tier: 0,
  isLive: () => redditLive,
  enabled: () => true,
  fetchMentions: fetchReddit,
};

/* -------------------------------- YouTube --------------------------------- */
// Tier 0 — needs a free YOUTUBE_API_KEY (Data API v3). Skipped without a key.

type YtSearchItem = { id?: { videoId?: string }; snippet?: { title?: string; description?: string; channelTitle?: string; publishedAt?: string } };
type YtVideoItem = { id?: string; statistics?: { viewCount?: string; likeCount?: string; commentCount?: string } };

let youtubeLive = false;

async function fetchYouTube(ctx: ConnectorContext): Promise<Mention[]> {
  youtubeLive = false;
  const key = env.YOUTUBE_API_KEY?.trim();
  if (!key) return [];
  try {
    const searchUrl =
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=date` +
      `&maxResults=${Math.min(ctx.limit, 15)}&q=${encodeURIComponent(ctx.query)}&key=${key}`;
    const sres = await timedFetch(searchUrl);
    if (!sres.ok) return [];
    const sjson = (await sres.json()) as { items?: YtSearchItem[] };
    const items = (sjson.items ?? []).filter((i) => i.id?.videoId);
    if (items.length === 0) return [];

    const ids = items.map((i) => i.id!.videoId!).join(",");
    const statsUrl = `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids}&key=${key}`;
    const stres = await timedFetch(statsUrl);
    const statsById = new Map<string, YtVideoItem["statistics"]>();
    if (stres.ok) {
      const stjson = (await stres.json()) as { items?: YtVideoItem[] };
      for (const v of stjson.items ?? []) if (v.id) statsById.set(v.id, v.statistics);
    }
    youtubeLive = true;
    return items.map((i) => {
      const vid = i.id!.videoId!;
      const st = statsById.get(vid);
      const views = clampInt(st?.viewCount);
      const likes = clampInt(st?.likeCount);
      const comments = clampInt(st?.commentCount);
      const text = `${i.snippet?.title ?? ""} ${i.snippet?.description ?? ""}`.trim().slice(0, 800);
      return {
        id: mentionId(),
        source: "youtube",
        sourceLabel: "YouTube",
        url: `https://www.youtube.com/watch?v=${vid}`,
        author: i.snippet?.channelTitle,
        title: i.snippet?.title,
        text,
        publishedAt: i.snippet?.publishedAt ?? new Date().toISOString(),
        metrics: { views, likes, comments },
        estimatedReach: Math.max(views, likes * 30 + 100),
        hashtags: extractHashtags(text),
      } satisfies Mention;
    });
  } catch (err) {
    logger.warn("[listening] youtube failed", { err: err instanceof Error ? err.message : String(err) });
    return [];
  }
}

export const youtubeConnector: Connector = {
  id: "youtube",
  label: "YouTube",
  tier: 0,
  isLive: () => youtubeLive,
  enabled: () => Boolean(env.YOUTUBE_API_KEY?.trim()),
  fetchMentions: fetchYouTube,
};

/* ------------------------------ Google News ------------------------------- */
// Free RSS search feed — no key. We parse the XML loosely.

let newsLive = false;

function parseRssItems(xml: string, limit: number) {
  const items: Array<{ title: string; link: string; pubDate: string; source: string }> = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1];
    const pick = (tag: string) =>
      block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`))?.[1] ?? "";
    const clean = (s: string) =>
      s
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .trim();
    items.push({
      title: clean(pick("title")),
      link: clean(pick("link")),
      pubDate: clean(pick("pubDate")),
      source: clean(pick("source")),
    });
    if (items.length >= limit) break;
  }
  return items;
}

async function fetchGoogleNews(ctx: ConnectorContext): Promise<Mention[]> {
  newsLive = false;
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(ctx.query)}&hl=en-US&gl=US&ceid=US:en`;
    const res = await timedFetch(url, { headers: { "User-Agent": "Bilva-Listening/1.0" } });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = parseRssItems(xml, Math.min(ctx.limit, 20));
    if (items.length === 0) return [];
    newsLive = true;
    return items
      .filter((it) => it.title)
      .map((it) => {
        const when = new Date(it.pubDate);
        return {
          id: mentionId(),
          source: "news",
          sourceLabel: it.source ? `News · ${it.source}` : "Google News",
          url: it.link || "https://news.google.com",
          author: it.source || undefined,
          title: it.title,
          text: it.title,
          publishedAt: Number.isNaN(when.getTime()) ? new Date().toISOString() : when.toISOString(),
          metrics: {},
          estimatedReach: 4500,
          hashtags: [],
        } satisfies Mention;
      });
  } catch (err) {
    logger.warn("[listening] google news failed", { err: err instanceof Error ? err.message : String(err) });
    return [];
  }
}

export const newsConnector: Connector = {
  id: "news",
  label: "Google News",
  tier: 0,
  isLive: () => newsLive,
  enabled: () => true,
  fetchMentions: fetchGoogleNews,
};

/* ------------------------------- Wikipedia -------------------------------- */
// Pageviews API — a strong free proxy for topic/search interest momentum.

let wikiLive = false;

async function fetchWikipedia(ctx: ConnectorContext): Promise<Mention[]> {
  wikiLive = false;
  const title = ctx.brandName || ctx.keywords[0];
  if (!title) return [];
  const slug = encodeURIComponent(title.replace(/\s+/g, "_"));
  try {
    const sumRes = await timedFetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`);
    if (!sumRes.ok) return [];
    const sum = (await sumRes.json()) as {
      title?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    if (!sum.extract) return [];

    // 30-day pageview trend → reach proxy.
    const end = new Date();
    const start = new Date(end.getTime() - 30 * 24 * 3600 * 1000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
    let views = 0;
    try {
      const pvUrl =
        `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/` +
        `${slug}/daily/${fmt(start)}/${fmt(end)}`;
      const pvRes = await timedFetch(pvUrl);
      if (pvRes.ok) {
        const pv = (await pvRes.json()) as { items?: Array<{ views?: number }> };
        views = (pv.items ?? []).reduce((s, it) => s + clampInt(it.views), 0);
      }
    } catch {
      /* pageviews optional */
    }
    wikiLive = true;
    return [
      {
        id: mentionId(),
        source: "wikipedia",
        sourceLabel: "Wikipedia",
        url: sum.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${slug}`,
        title: sum.title ?? title,
        text: sum.extract.slice(0, 800),
        publishedAt: new Date().toISOString(),
        metrics: { views },
        estimatedReach: Math.max(1000, Math.round(views / 30)),
        hashtags: [],
        lang: "en",
      } satisfies Mention,
    ];
  } catch (err) {
    logger.warn("[listening] wikipedia failed", { err: err instanceof Error ? err.message : String(err) });
    return [];
  }
}

export const wikipediaConnector: Connector = {
  id: "wikipedia",
  label: "Wikipedia",
  tier: 0,
  isLive: () => wikiLive,
  enabled: () => true,
  fetchMentions: fetchWikipedia,
};

export const tier0Connectors: Connector[] = [
  redditConnector,
  youtubeConnector,
  newsConnector,
  wikipediaConnector,
];
