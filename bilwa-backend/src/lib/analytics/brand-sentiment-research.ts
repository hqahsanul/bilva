import { env } from "../config/env.js";
import { BrandAnalyticsInsightModel, BrandModel } from "../models/index.js";
import type { BrandAnalyticsInsight } from "../models/brand-analytics-insight.model.js";

export type WebSnippet = { title: string; text: string; url: string };

export type BrandInsightPayload = {
  query: string;
  sentimentScore: number;
  sentimentLabel: "positive" | "neutral" | "mixed" | "cautious";
  summary: string;
  suggestions: string[];
  sources: Array<{ title: string; url: string }>;
  platformSignals: string[];
  generatedAt: string;
  fromCache: boolean;
};

type PlatformContext = {
  brandName: string;
  tagline?: string;
  focusTags: string[];
  campaignSpendUSD: number;
  hires: number;
  sponsorshipAccepted: number;
  sponsorshipPaidUSD: number;
  partnershipsActive: number;
};

const CACHE_DAYS = 7;

function normalizeQuery(parts: string[]) {
  return parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join(" ")
    .slice(0, 200);
}

async function fetchDuckDuckGo(query: string): Promise<WebSnippet[]> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      AbstractText?: string;
      AbstractURL?: string;
      Heading?: string;
      RelatedTopics?: Array<{ Text?: string; FirstURL?: string; Topics?: Array<{ Text?: string; FirstURL?: string }> }>;
    };
    const out: WebSnippet[] = [];
    if (data.AbstractText && data.AbstractURL) {
      out.push({
        title: data.Heading ?? query,
        text: data.AbstractText,
        url: data.AbstractURL,
      });
    }
    for (const topic of data.RelatedTopics ?? []) {
      if (topic.Text && topic.FirstURL) {
        out.push({ title: topic.Text.slice(0, 80), text: topic.Text, url: topic.FirstURL });
      }
      for (const sub of topic.Topics ?? []) {
        if (sub.Text && sub.FirstURL) {
          out.push({ title: sub.Text.slice(0, 80), text: sub.Text, url: sub.FirstURL });
        }
      }
      if (out.length >= 5) break;
    }
    return out.slice(0, 6);
  } catch {
    return [];
  }
}

async function fetchWikipediaSummary(title: string): Promise<WebSnippet | null> {
  const slug = encodeURIComponent(title.replace(/\s+/g, "_"));
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; extract?: string; content_urls?: { desktop?: { page?: string } } };
    if (!data.extract) return null;
    return {
      title: data.title ?? title,
      text: data.extract,
      url: data.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${slug}`,
    };
  } catch {
    return null;
  }
}

async function synthesizeWithOpenAI(
  query: string,
  snippets: WebSnippet[],
  platform: PlatformContext,
): Promise<{ summary: string; sentimentScore: number; sentimentLabel: BrandInsightPayload["sentimentLabel"]; suggestions: string[] } | null> {
  const key = env.OPENAI_API_KEY;
  if (!key) return null;

  const context = [
    `Brand: ${platform.brandName}`,
    platform.tagline ? `Tagline: ${platform.tagline}` : "",
    platform.focusTags.length ? `Focus: ${platform.focusTags.join(", ")}` : "",
    `On-platform: $${platform.campaignSpendUSD} campaign spend, ${platform.hires} hires, ${platform.sponsorshipAccepted} sponsorships accepted ($${platform.sponsorshipPaidUSD}), ${platform.partnershipsActive} active partnerships.`,
    snippets.length
      ? `Web snippets:\n${snippets.map((s) => `- ${s.title}: ${s.text.slice(0, 280)}`).join("\n")}`
      : "No web snippets found.",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are a brand marketing analyst. Respond ONLY with valid JSON: sentimentScore (0-100), sentimentLabel (positive|neutral|mixed|cautious), summary (2-4 sentences), suggestions (array of 5 actionable strings for influencer marketing).",
          },
          {
            role: "user",
            content: `Analyze brand presence and perception for query/topic: "${query}".\n\n${context}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      sentimentScore?: number;
      sentimentLabel?: string;
      summary?: string;
      suggestions?: string[];
    };
    const label = ["positive", "neutral", "mixed", "cautious"].includes(parsed.sentimentLabel ?? "")
      ? (parsed.sentimentLabel as BrandInsightPayload["sentimentLabel"])
      : "neutral";
    return {
      summary: String(parsed.summary ?? "").slice(0, 4000),
      sentimentScore: Math.min(100, Math.max(0, Number(parsed.sentimentScore) || 50)),
      sentimentLabel: label,
      suggestions: (parsed.suggestions ?? []).map(String).slice(0, 8),
    };
  } catch {
    return null;
  }
}

function heuristicSynthesis(
  query: string,
  snippets: WebSnippet[],
  platform: PlatformContext,
): Pick<BrandInsightPayload, "summary" | "sentimentScore" | "sentimentLabel" | "suggestions"> {
  const textBlob = snippets.map((s) => s.text.toLowerCase()).join(" ");
  const positiveWords = ["growth", "leading", "award", "innovative", "trusted", "popular", "success"];
  const cautionWords = ["lawsuit", "controversy", "recall", "scandal", "decline", "criticism", "boycott"];
  let score = 52;
  for (const w of positiveWords) if (textBlob.includes(w)) score += 4;
  for (const w of cautionWords) if (textBlob.includes(w)) score -= 8;
  if (platform.sponsorshipAccepted > 0) score += 3;
  if (platform.hires > 2) score += 4;
  if (platform.partnershipsActive > 0) score += 3;
  score = Math.min(92, Math.max(28, score));

  const sentimentLabel: BrandInsightPayload["sentimentLabel"] =
    score >= 68 ? "positive" : score >= 55 ? "neutral" : score >= 42 ? "mixed" : "cautious";

  const webNote =
    snippets.length > 0
      ? `Public web signals for “${query}” mention ${snippets[0]!.title.toLowerCase()} and related topics.`
      : `Limited public web data was found for “${query}”; insights lean on your Bilva activity.`;

  const summary = `${platform.brandName}: ${webNote} On Bilva you have spent $${platform.campaignSpendUSD} on campaigns with ${platform.hires} creator hires, ${platform.sponsorshipAccepted} accepted sponsorships, and ${platform.partnershipsActive} active partnerships.`;

  const suggestions = [
    `Double down on topics aligned with: ${platform.focusTags.slice(0, 3).join(", ") || query}.`,
    platform.hires < 3
      ? "Launch a short creator campaign to test messaging before larger sponsorship spends."
      : "Convert top-performing campaign creators into ambassador partnerships for longer retention.",
    platform.sponsorshipAccepted === 0
      ? "Send 3–5 targeted sponsorship offers to creators whose audience matches your focus tags."
      : "Renew accepted creators with structured deliverables and UTM-tracked links.",
    "Monitor sentiment monthly by refreshing brand insights after major launches or PR events.",
    snippets.length
      ? "Reference trending public narratives in briefs so creator content feels timely and authentic."
      : "Add focus tags and a clear tagline on your brand profile to improve discoverability and AI context.",
  ];

  return { summary, sentimentScore: score, sentimentLabel, suggestions };
}

function docToPayload(doc: BrandAnalyticsInsight, fromCache: boolean): BrandInsightPayload {
  return {
    query: doc.query,
    sentimentScore: doc.sentimentScore,
    sentimentLabel: doc.sentimentLabel as BrandInsightPayload["sentimentLabel"],
    summary: doc.summary,
    suggestions: doc.suggestions ?? [],
    sources: (doc.sources ?? []).map((s) => ({ title: s.title, url: s.url })),
    platformSignals: doc.platformSignals ?? [],
    generatedAt: (doc.generatedAt ?? new Date()).toISOString(),
    fromCache,
  };
}

export async function getCachedBrandInsight(brandPubId: string, query: string): Promise<BrandInsightPayload | null> {
  const brand = await BrandModel.findOne({ pub_id: brandPubId }).select("_id").lean();
  if (!brand) return null;
  const doc = await BrandAnalyticsInsightModel.findOne({ brandId: brand._id, query }).lean();
  if (!doc) return null;
  if (doc.expiresAt && doc.expiresAt < new Date()) return null;
  return docToPayload(doc as BrandAnalyticsInsight, true);
}

export async function getLatestBrandInsight(brandPubId: string): Promise<BrandInsightPayload | null> {
  const brand = await BrandModel.findOne({ pub_id: brandPubId }).select("_id").lean();
  if (!brand) return null;
  const doc = await BrandAnalyticsInsightModel.findOne({ brandId: brand._id })
    .sort({ generatedAt: -1 })
    .lean();
  if (!doc || (doc.expiresAt && doc.expiresAt < new Date())) return null;
  return docToPayload(doc as BrandAnalyticsInsight, true);
}

export async function generateBrandInsight(
  brandId: string,
  opts: { keywords?: string; topic?: string; platform: PlatformContext; forceRefresh?: boolean },
): Promise<BrandInsightPayload> {
  const brand = await BrandModel.findOne({ pub_id: brandId }).lean();
  if (!brand) throw new Error("Brand not found");
  const brandOid = brand._id;

  const query = normalizeQuery([
    opts.topic ?? "",
    opts.keywords ?? "",
    brand.name,
    ...(brand.focusTags ?? []).slice(0, 3),
  ]);
  if (!query) throw new Error("Query required");

  if (!opts.forceRefresh) {
    const cached = await getCachedBrandInsight(brandId, query);
    if (cached) return cached;
  }

  const [wiki, ddg] = await Promise.all([
    fetchWikipediaSummary(brand.name),
    fetchDuckDuckGo(query),
  ]);
  const snippets = [...(wiki ? [wiki] : []), ...ddg];

  const platform: PlatformContext = {
    ...opts.platform,
    brandName: brand.name,
    tagline: brand.tagline ?? undefined,
    focusTags: brand.focusTags ?? [],
  };

  const ai = await synthesizeWithOpenAI(query, snippets, platform);
  const synthesized = ai ?? heuristicSynthesis(query, snippets, platform);

  const platformSignals = [
    `Campaign spend: $${platform.campaignSpendUSD}`,
    `Creator hires: ${platform.hires}`,
    `Sponsorships accepted: ${platform.sponsorshipAccepted} ($${platform.sponsorshipPaidUSD})`,
    `Active partnerships: ${platform.partnershipsActive}`,
  ];

  const expiresAt = new Date();
  expiresAt.setUTCDate(expiresAt.getUTCDate() + CACHE_DAYS);

  const sources = snippets.map((s) => ({ title: s.title, url: s.url }));

  await BrandAnalyticsInsightModel.findOneAndUpdate(
    { brandId: brandOid, query },
    {
      brandId: brandOid,
      query,
      sentimentScore: synthesized.sentimentScore,
      sentimentLabel: synthesized.sentimentLabel,
      summary: synthesized.summary,
      suggestions: synthesized.suggestions,
      sources,
      platformSignals,
      generatedAt: new Date(),
      expiresAt,
    },
    { upsert: true, new: true },
  );

  return {
    query,
    sentimentScore: synthesized.sentimentScore,
    sentimentLabel: synthesized.sentimentLabel,
    summary: synthesized.summary,
    suggestions: synthesized.suggestions,
    sources,
    platformSignals,
    generatedAt: new Date().toISOString(),
    fromCache: false,
  };
}
