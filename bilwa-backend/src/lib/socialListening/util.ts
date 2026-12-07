import { newId } from "../utils/id.js";

export function mentionId() {
  return newId("mnt");
}

export async function timedFetch(url: string, init: RequestInit = {}, ms = 8000) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
}

export function extractHashtags(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/#(\w{2,40})/g)) out.add(`#${m[1].toLowerCase()}`);
  return [...out].slice(0, 8);
}

export function clampInt(n: unknown, fallback = 0) {
  const v = Number(n);
  return Number.isFinite(v) ? Math.round(v) : fallback;
}

export function isoDay(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Brand24-style content categories used across category charts and source filters. */
export const CATEGORY_ORDER = [
  "x",
  "facebook",
  "instagram",
  "tiktok",
  "videos",
  "podcasts",
  "blogs",
  "news",
  "web",
  "reddit",
] as const;
export type Category = (typeof CATEGORY_ORDER)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  x: "X (Twitter)",
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  videos: "Videos",
  podcasts: "Podcasts",
  blogs: "Blogs",
  news: "News",
  web: "Web",
  reddit: "Reddit",
};

/** Map a normalized mention source to a display category. */
export function platformCategory(source: string): Category {
  switch (source) {
    case "x":
      return "x";
    case "facebook":
      return "facebook";
    case "instagram":
      return "instagram";
    case "tiktok":
      return "tiktok";
    case "youtube":
      return "videos";
    case "news":
      return "news";
    case "reddit":
      return "reddit";
    case "wikipedia":
    case "web":
      return "web";
    default:
      return "web";
  }
}

/** Sources considered "social media" (vs news/web/owned). */
const SOCIAL_SOURCES = new Set(["x", "facebook", "instagram", "tiktok", "youtube", "reddit", "threads"]);
export function isSocialSource(source: string) {
  return SOCIAL_SOURCES.has(source);
}

/** Advertising Value Equivalent in USD from reach (configurable CPM). */
export const AVE_CPM_USD = 25;
export function computeAve(reach: number) {
  return Math.round((reach / 1000) * AVE_CPM_USD);
}

/** 0–10 influence score for a mention from reach and author followers (log scale). */
export function computeInfluence(reach: number, followers = 0) {
  const basis = Math.max(reach, followers * 0.25, 1);
  return Math.max(0, Math.min(10, Math.round(Math.log10(basis) * 1.7)));
}

/** Extract a clean domain from a URL for "most active sites". */
export function domainFromUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host || null;
  } catch {
    return null;
  }
}

/** Minimal Plutchik emotion lexicon for emotion-share analysis. */
const EMOTION_LEXICON: Record<string, string[]> = {
  trust: ["trusted", "reliable", "honest", "verified", "authentic", "secure", "proven", "quality", "recommend", "loyal"],
  joy: ["love", "loved", "happy", "amazing", "awesome", "great", "fantastic", "excited", "enjoy", "beautiful", "perfect", "win"],
  anticipation: ["soon", "upcoming", "launch", "waiting", "expect", "future", "next", "coming", "preorder", "anticipate"],
  surprise: ["wow", "unexpected", "shocked", "surprised", "sudden", "unbelievable", "crazy", "insane"],
  fear: ["worried", "scared", "risk", "concern", "afraid", "danger", "uncertain", "anxious"],
  sadness: ["sad", "disappointed", "miss", "unfortunate", "sorry", "regret", "down", "cry"],
  anger: ["angry", "furious", "hate", "annoyed", "frustrated", "outrage", "mad", "rage"],
  disgust: ["disgusting", "gross", "awful", "terrible", "worst", "scam", "fraud", "garbage", "nasty"],
};

export const EMOTIONS = Object.keys(EMOTION_LEXICON);

/** Tally emotion hits in a text blob. */
export function scoreEmotions(text: string): Record<string, number> {
  const blob = text.toLowerCase();
  const out: Record<string, number> = {};
  for (const [emotion, words] of Object.entries(EMOTION_LEXICON)) {
    let hits = 0;
    for (const w of words) if (blob.includes(w)) hits += 1;
    if (hits) out[emotion] = hits;
  }
  return out;
}

/** Period-over-period percentage change. */
export function growthPct(recent: number, older: number) {
  if (older > 0) return Math.round(((recent - older) / older) * 100);
  return recent > 0 ? 100 : 0;
}

/** Deterministic-ish jitter from a seed string (keeps dummy data stable per query). */
export function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
