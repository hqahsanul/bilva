import type { Mention } from "./types.js";
import {
  AVE_CPM_USD,
  CATEGORY_ORDER,
  computeAve,
  computeInfluence,
  domainFromUrl,
  growthPct,
  isSocialSource,
  isoDay,
  platformCategory,
  scoreEmotions,
} from "./util.js";

export type NamedCount = { name: string; count: number; reach: number; pct: number };
export type CategoryCount = { category: string; count: number; reach: number; pct: number };
export type SentimentByCategory = { category: string; positive: number; neutral: number; negative: number };
export type ActiveSite = { domain: string; url: string; count: number; reach: number };
export type EmotionShare = { emotion: string; pct: number };

export type ListeningOverview = {
  totalMentions: number;
  totalReach: number;
  positiveMentions: number;
  negativeMentions: number;
  neutralMentions: number;
  averagePresenceScore: number;
  ave: number;
  socialReach: number;
  nonSocialReach: number;
  ugc: number;
  socialMentions: number;
  nonSocialMentions: number;
  reactions: number;
  comments: number;
  shares: number;
  totalInteractions: number;
};

export type HotHours = {
  mentions: number[][];
  reach: number[][];
  interactions: number[][];
  best: { day: number; hour: number; metric: string; value: number } | null;
};

export type ListeningDeltas = { mentions: number; reach: number; ave: number; interactions: number };

export type AggregateResult = {
  totals: { mentions: number; reach: number; authors: number; positivePct: number };
  overview: ListeningOverview;
  deltas: ListeningDeltas;
  sentimentScore: number;
  sentimentLabel: "positive" | "neutral" | "mixed" | "cautious";
  volumeTimeline: Array<{ date: string; count: number; reach: number }>;
  sentimentTimeline: Array<{ date: string; positive: number; neutral: number; negative: number }>;
  sentimentBreakdown: { positive: number; neutral: number; negative: number };
  sourceBreakdown: NamedCount[];
  mentionsByCategory: CategoryCount[];
  sentimentByCategory: SentimentByCategory[];
  activeSites: ActiveSite[];
  hotHours: HotHours;
  emotionsShare: EmotionShare[];
  shareOfVoice: NamedCount[];
  topMentions: Mention[];
  topAuthors: NamedCount[];
  hashtags: NamedCount[];
  wordCloud: Array<{ term: string; weight: number }>;
  spikes: Array<{ date: string; magnitude: number; note: string }>;
};

export type MentionFilters = {
  /** Category ids to include (empty = all). */
  sources?: string[];
  /** Sentiment labels to include (empty = all). */
  sentiment?: Array<"positive" | "neutral" | "negative">;
  /** Minimum influence score 0–10. */
  minInfluence?: number;
};

const STOPWORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "any", "can", "had", "her", "was", "one",
  "our", "out", "day", "get", "has", "him", "his", "how", "man", "new", "now", "old", "see", "two",
  "way", "who", "boy", "did", "its", "let", "put", "say", "she", "too", "use", "this", "that", "with",
  "from", "they", "have", "your", "just", "like", "what", "when", "will", "about", "their", "would",
  "there", "been", "more", "very", "really", "https", "http", "www", "com", "amp", "via", "into",
]);

function buildDays(sinceDays: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = sinceDays - 1; i >= 0; i--) {
    out.push(isoDay(new Date(now.getTime() - i * 864e5)));
  }
  return out;
}

function topCounts(map: Map<string, { count: number; reach: number }>, total: number, limit: number): NamedCount[] {
  return [...map.entries()]
    .map(([name, v]) => ({ name, count: v.count, reach: v.reach, pct: total > 0 ? Math.round((v.count / total) * 100) : 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

function emptyMatrix(): number[][] {
  return Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
}

function mentionInteractions(m: Mention) {
  const { likes = 0, comments = 0, shares = 0, upvotes = 0 } = m.metrics ?? {};
  return { reactions: likes + upvotes, comments, shares, total: likes + upvotes + comments + shares };
}

/** Apply interactive filters (source category, sentiment, min influence) to mentions. */
export function filterMentions(mentions: Mention[], filters: MentionFilters): Mention[] {
  const sources = filters.sources?.length ? new Set(filters.sources) : null;
  const sentiment = filters.sentiment?.length ? new Set(filters.sentiment) : null;
  const minInfluence = filters.minInfluence ?? 0;
  return mentions.filter((m) => {
    if (sources && !sources.has(platformCategory(m.source))) return false;
    if (sentiment && !sentiment.has(m.sentimentLabel ?? "neutral")) return false;
    const influence = m.influence ?? computeInfluence(m.estimatedReach, m.authorFollowers);
    if (influence < minInfluence) return false;
    return true;
  });
}

export function aggregateMentions(
  mentions: Mention[],
  opts: { brandName: string; competitors: string[]; sinceDays: number },
): AggregateResult {
  const { brandName, competitors, sinceDays } = opts;
  const days = buildDays(sinceDays);
  const dayIndex = new Set(days);

  const volumeMap = new Map<string, { count: number; reach: number }>();
  const sentimentMap = new Map<string, { positive: number; neutral: number; negative: number }>();
  for (const d of days) {
    volumeMap.set(d, { count: 0, reach: 0 });
    sentimentMap.set(d, { positive: 0, neutral: 0, negative: 0 });
  }

  const sourceMap = new Map<string, { count: number; reach: number }>();
  const authorMap = new Map<string, { count: number; reach: number }>();
  const hashtagMap = new Map<string, { count: number; reach: number }>();
  const wordMap = new Map<string, number>();
  const sentimentBreakdown = { positive: 0, neutral: 0, negative: 0 };
  const sovMap = new Map<string, { count: number; reach: number }>();
  const authors = new Set<string>();

  // New aggregates
  const categoryMap = new Map<string, { count: number; reach: number }>();
  const catSentimentMap = new Map<string, { positive: number; neutral: number; negative: number }>();
  const siteMap = new Map<string, { url: string; count: number; reach: number }>();
  const emotionTotals: Record<string, number> = {};
  const hotMentions = emptyMatrix();
  const hotReach = emptyMatrix();
  const hotInteractions = emptyMatrix();

  let totalReach = 0;
  let socialReach = 0;
  let nonSocialReach = 0;
  let socialMentions = 0;
  let nonSocialMentions = 0;
  let ugc = 0;
  let reactions = 0;
  let comments = 0;
  let shares = 0;

  const sovTargets = [brandName, ...competitors].filter(Boolean);
  for (const t of sovTargets) sovMap.set(t, { count: 0, reach: 0 });

  for (const m of mentions) {
    const when = new Date(m.publishedAt);
    const day = isoDay(when);
    const reach = m.estimatedReach || 0;
    totalReach += reach;

    const label = m.sentimentLabel ?? "neutral";
    const category = platformCategory(m.source);
    const social = isSocialSource(m.source);
    const inter = mentionInteractions(m);

    reactions += inter.reactions;
    comments += inter.comments;
    shares += inter.shares;

    if (social) {
      socialMentions += 1;
      socialReach += reach;
      if (m.author) ugc += 1;
    } else {
      nonSocialMentions += 1;
      nonSocialReach += reach;
    }

    if (dayIndex.has(day)) {
      const v = volumeMap.get(day)!;
      v.count += 1;
      v.reach += reach;
      sentimentMap.get(day)![label] += 1;
    }

    sentimentBreakdown[label] += 1;

    const src = sourceMap.get(m.sourceLabel) ?? { count: 0, reach: 0 };
    src.count += 1;
    src.reach += reach;
    sourceMap.set(m.sourceLabel, src);

    const cat = categoryMap.get(category) ?? { count: 0, reach: 0 };
    cat.count += 1;
    cat.reach += reach;
    categoryMap.set(category, cat);

    const cs = catSentimentMap.get(category) ?? { positive: 0, neutral: 0, negative: 0 };
    cs[label] += 1;
    catSentimentMap.set(category, cs);

    const domain = domainFromUrl(m.url);
    if (domain) {
      const site = siteMap.get(domain) ?? { url: m.url, count: 0, reach: 0 };
      site.count += 1;
      site.reach += reach;
      siteMap.set(domain, site);
    }

    // Hot hours (UTC).
    const d = when.getUTCDay();
    const h = when.getUTCHours();
    if (d >= 0 && d < 7 && h >= 0 && h < 24) {
      hotMentions[d][h] += 1;
      hotReach[d][h] += reach;
      hotInteractions[d][h] += inter.total;
    }

    if (m.author) {
      authors.add(m.author);
      const a = authorMap.get(m.author) ?? { count: 0, reach: 0 };
      a.count += 1;
      a.reach += reach;
      authorMap.set(m.author, a);
    }

    for (const tag of m.hashtags) {
      const hh = hashtagMap.get(tag) ?? { count: 0, reach: 0 };
      hh.count += 1;
      hh.reach += reach;
      hashtagMap.set(tag, hh);
    }

    const blob = `${m.title ?? ""} ${m.text}`;
    for (const w of blob.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)) {
      if (w.length < 3 || STOPWORDS.has(w)) continue;
      wordMap.set(w, (wordMap.get(w) ?? 0) + 1);
    }

    const emotions = scoreEmotions(blob);
    for (const [emo, hits] of Object.entries(emotions)) {
      emotionTotals[emo] = (emotionTotals[emo] ?? 0) + hits;
    }
    // Fallback emotion seeding from sentiment so the chart is never empty.
    if (Object.keys(emotions).length === 0) {
      const seed = label === "positive" ? "trust" : label === "negative" ? "anger" : "anticipation";
      emotionTotals[seed] = (emotionTotals[seed] ?? 0) + 1;
    }

    const blobLower = blob.toLowerCase();
    for (const t of sovTargets) {
      if (blobLower.includes(t.toLowerCase())) {
        const sv = sovMap.get(t)!;
        sv.count += 1;
        sv.reach += reach;
      }
    }
  }

  const total = mentions.length;
  const positivePct = total > 0 ? Math.round((sentimentBreakdown.positive / total) * 100) : 0;
  const negativePct = total > 0 ? Math.round((sentimentBreakdown.negative / total) * 100) : 0;

  const sentimentScore = Math.max(0, Math.min(100, Math.round(50 + (positivePct - negativePct) * 0.6)));
  const sentimentLabel: AggregateResult["sentimentLabel"] =
    sentimentScore >= 65 ? "positive" : sentimentScore >= 52 ? "neutral" : sentimentScore >= 42 ? "mixed" : "cautious";

  const sovTotal = [...sovMap.values()].reduce((s, v) => s + v.count, 0);
  const shareOfVoice: NamedCount[] = sovTargets
    .map((name) => {
      const v = sovMap.get(name)!;
      return { name, count: v.count, reach: v.reach, pct: sovTotal > 0 ? Math.round((v.count / sovTotal) * 100) : 0 };
    })
    .sort((a, b) => b.count - a.count);

  // Spike detection.
  const counts = days.map((d) => volumeMap.get(d)!.count);
  const spikes: AggregateResult["spikes"] = [];
  for (let i = 1; i < counts.length; i++) {
    const prior = counts.slice(Math.max(0, i - 5), i);
    const avg = prior.reduce((s, c) => s + c, 0) / Math.max(1, prior.length);
    if (avg >= 1 && counts[i] >= avg * 2) {
      const magnitude = Math.round((counts[i] / avg) * 100);
      spikes.push({ date: days[i], magnitude, note: `Mentions jumped to ${magnitude}% of the prior average.` });
    }
  }

  // Mentions by category — fixed order so the donut legend is stable.
  const mentionsByCategory: CategoryCount[] = CATEGORY_ORDER.map((category) => {
    const v = categoryMap.get(category) ?? { count: 0, reach: 0 };
    return { category, count: v.count, reach: v.reach, pct: total > 0 ? Math.round((v.count / total) * 100) : 0 };
  });

  const sentimentByCategory: SentimentByCategory[] = [...catSentimentMap.entries()]
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.positive + b.neutral + b.negative - (a.positive + a.neutral + a.negative))
    .slice(0, 8);

  const activeSites: ActiveSite[] = [...siteMap.entries()]
    .map(([domain, v]) => ({ domain, url: v.url, count: v.count, reach: v.reach }))
    .sort((a, b) => b.count - a.count || b.reach - a.reach)
    .slice(0, 20);

  const emotionHitTotal = Object.values(emotionTotals).reduce((s, v) => s + v, 0);
  const emotionsShare: EmotionShare[] = Object.entries(emotionTotals)
    .map(([emotion, hits]) => ({ emotion, pct: emotionHitTotal > 0 ? Math.round((hits / emotionHitTotal) * 100) : 0 }))
    .filter((e) => e.pct > 0)
    .sort((a, b) => b.pct - a.pct);

  // Hot hours best slot (by reach).
  let best: HotHours["best"] = null;
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      if (!best || hotReach[d][h] > best.value) best = { day: d, hour: h, metric: "reach", value: hotReach[d][h] };
    }
  }
  if (best && best.value === 0) best = null;

  // Overview.
  const totalInteractions = reactions + comments + shares;
  const ave = computeAve(totalReach);
  const averagePresenceScore = Math.max(
    0,
    Math.min(100, Math.round(Math.log10(total + 1) * 16 + Math.log10(totalReach + 1) * 6)),
  );

  const overview: ListeningOverview = {
    totalMentions: total,
    totalReach,
    positiveMentions: sentimentBreakdown.positive,
    negativeMentions: sentimentBreakdown.negative,
    neutralMentions: sentimentBreakdown.neutral,
    averagePresenceScore,
    ave,
    socialReach,
    nonSocialReach,
    ugc,
    socialMentions,
    nonSocialMentions,
    reactions,
    comments,
    shares,
    totalInteractions,
  };

  // Period-over-period deltas (recent half vs older half of the window).
  const mid = Math.floor(days.length / 2);
  const olderCounts = days.slice(0, mid).map((d) => volumeMap.get(d)!);
  const recentCounts = days.slice(mid).map((d) => volumeMap.get(d)!);
  const sum = (arr: { count: number; reach: number }[], k: "count" | "reach") => arr.reduce((s, v) => s + v[k], 0);
  const mentionsRecent = sum(recentCounts, "count");
  const mentionsOlder = sum(olderCounts, "count");
  const reachRecent = sum(recentCounts, "reach");
  const reachOlder = sum(olderCounts, "reach");
  const deltas: ListeningDeltas = {
    mentions: growthPct(mentionsRecent, mentionsOlder),
    reach: growthPct(reachRecent, reachOlder),
    ave: growthPct(computeAve(reachRecent), computeAve(reachOlder)),
    interactions: growthPct(reachRecent, reachOlder),
  };

  return {
    totals: { mentions: total, reach: totalReach, authors: authors.size, positivePct },
    overview,
    deltas,
    sentimentScore,
    sentimentLabel,
    volumeTimeline: days.map((d) => ({ date: d, ...volumeMap.get(d)! })),
    sentimentTimeline: days.map((d) => ({ date: d, ...sentimentMap.get(d)! })),
    sentimentBreakdown,
    sourceBreakdown: topCounts(sourceMap, total, 8),
    mentionsByCategory,
    sentimentByCategory,
    activeSites,
    hotHours: { mentions: hotMentions, reach: hotReach, interactions: hotInteractions, best },
    emotionsShare,
    shareOfVoice,
    topMentions: [...mentions].sort((a, b) => b.estimatedReach - a.estimatedReach).slice(0, 8),
    topAuthors: topCounts(authorMap, total, 6),
    hashtags: topCounts(hashtagMap, total, 12),
    wordCloud: [...wordMap.entries()]
      .map(([term, weight]) => ({ term, weight }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 40),
    spikes: spikes.slice(-5),
  };
}

export { AVE_CPM_USD };
