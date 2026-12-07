import type { Types } from "mongoose";
import { StoreAiInsightModel } from "../models/store-ai-insight.model.js";
import type { StorePage } from "../models/store-page.model.js";
import { StoreHeatmapDailyModel } from "../models/store-heatmap-daily.model.js";
import { StoreProductModel } from "../models/store-product.model.js";
import { StoreVisitModel } from "../models/store-visit.model.js";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { OpenRouter } from "@openrouter/sdk";
import { z } from "zod";

function dateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

type Insight = {
  kind: string;
  title: string;
  message: string;
  action?: string;
  impact: "low" | "medium" | "high";
};

const AiOutputSchema = z.object({
  summary: z.string().min(1).max(1200),
  insights: z
    .array(
      z.object({
        kind: z.string().min(1).max(64),
        title: z.string().min(1).max(160),
        message: z.string().min(1).max(600),
        action: z.string().max(240).optional(),
        impact: z.enum(["low", "medium", "high"]),
      }),
    )
    .min(1)
    .max(8),
});

function isOpenRouterConfigured() {
  return Boolean(env.OPENROUTER_API_KEY?.trim() && env.OPENROUTER_MODEL?.trim());
}

function stripJsonFence(raw: string) {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  return fenced ?? trimmed;
}

async function callOpenRouterJson(system: string, user: string) {
  const apiKey = env.OPENROUTER_API_KEY?.trim();
  const model = env.OPENROUTER_MODEL?.trim();
  if (!apiKey || !model) throw new Error("OPENROUTER not configured");

  const openrouter = new OpenRouter({ apiKey });
  const stream = await openrouter.chat.send({
    chatRequest: {
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      stream: true,
      maxTokens: 1200,
      temperature: 0.35,
    },
  });

  let text = "";
  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) text += content;
  }
  return text.trim();
}

function buildHeuristicInsights(args: {
  views: number;
  clicks: number;
  sessions: number;
  scroll75: number;
  products: Array<{ title: string; salesCount?: number | null; revenueUSD?: number | null }>;
  topButton?: { label: string; clicks: number };
  totalButtonClicks: number;
  topCountry?: { country: string; visitors: number };
}): Insight[] {
  const { sessions, scroll75, products, topButton, totalButtonClicks, topCountry } = args;
  const insights: Insight[] = [];

  if (topButton && totalButtonClicks > 0) {
    const share = Math.round((topButton.clicks / totalButtonClicks) * 100);
    insights.push({
      kind: "button_position",
      title: `${topButton.label} is driving attention`,
      message: `Your ${topButton.label} button receives ${share}% of tracked button clicks in the last 7 days.`,
      action:
        share >= 35
          ? "Move it higher on the page and add a related offer directly below it."
          : "Keep it visible and test stronger copy (benefit + urgency).",
      impact: share >= 35 ? "high" : "medium",
    });
  }

  if (sessions > 0) {
    const deepScroll = Math.round((scroll75 / sessions) * 100);
    insights.push({
      kind: "scroll_depth",
      title: deepScroll >= 50 ? "Visitors are reading deeply" : "Most visitors leave before lower sections",
      message: `${deepScroll}% of sessions reached at least 75% scroll depth.`,
      action:
        deepScroll < 50
          ? "Move your strongest product + email capture above the fold."
          : "Place premium offers lower on the page because visitors are reaching them.",
      impact: deepScroll < 35 ? "high" : "medium",
    });
  }

  if (topCountry) {
    insights.push({
      kind: "location",
      title: `${topCountry.country} is your strongest visitor location`,
      message: `${topCountry.visitors} tracked session${topCountry.visitors === 1 ? "" : "s"} came from ${topCountry.country}.`,
      action: "Add location-specific shipping notes, currency cues, or a local CTA.",
      impact: "medium",
    });
  }

  const topProduct = products[0];
  if (topProduct) {
    insights.push({
      kind: "product_mix",
      title: `${topProduct.title} is your strongest product`,
      message: `${topProduct.title} has ${topProduct.salesCount ?? 0} sale${(topProduct.salesCount ?? 0) === 1 ? "" : "s"} and $${Math.round(topProduct.revenueUSD ?? 0)} revenue.`,
      action: "Feature it as the first product and use it as your primary CTA.",
      impact: (topProduct.salesCount ?? 0) > 0 ? "high" : "low",
    });
  }

  if (insights.length === 0) {
    insights.push({
      kind: "activation",
      title: "Not enough traffic yet",
      message: "Share your Linkme/store link to collect a few days of views and clicks for better recommendations.",
      action: "Start with a clear headline, one primary CTA, and a lead capture form.",
      impact: "medium",
    });
  }

  return insights.slice(0, 6);
}

export async function generateStoreAiAdvisor(store: StorePage & { _id: Types.ObjectId }) {
  const end = new Date();
  const start = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  const periodStart = dateOnly(start);
  const periodEnd = dateOnly(end);

  const [visits, heatmaps, products] = await Promise.all([
    StoreVisitModel.find({ storeId: store._id, date: { $gte: periodStart } }).lean(),
    StoreHeatmapDailyModel.find({ storeId: store._id, date: { $gte: periodStart } }).lean(),
    StoreProductModel.find({ storeId: store._id }).sort({ salesCount: -1, revenueUSD: -1 }).lean(),
  ]);

  const views = visits.reduce((s, v) => s + (v.views ?? 0), 0);
  const clicks = visits.reduce((s, v) => s + (v.clicks ?? 0), 0);
  const ctr = views > 0 ? Math.round((clicks / views) * 100) : 0;
  const buttonMap = new Map<string, { label: string; kind: string; clicks: number }>();
  const countryMap = new Map<string, number>();
  let deviceMobile = 0;
  let deviceTablet = 0;
  let deviceDesktop = 0;
  let sessions = 0;
  let scroll75 = 0;
  for (const row of heatmaps) {
    sessions += row.sessions ?? 0;
    scroll75 += row.scroll75 ?? 0;
    deviceMobile += row.deviceMobile ?? 0;
    deviceTablet += row.deviceTablet ?? 0;
    deviceDesktop += row.deviceDesktop ?? 0;
    for (const b of row.buttons ?? []) {
      const prev = buttonMap.get(b.key);
      if (prev) prev.clicks += b.clicks ?? 0;
      else buttonMap.set(b.key, { label: b.label, kind: b.kind, clicks: b.clicks ?? 0 });
    }
    for (const loc of row.locations ?? []) {
      countryMap.set(loc.country, (countryMap.get(loc.country) ?? 0) + (loc.visitors ?? 0));
    }
  }

  const totalButtonClicks = [...buttonMap.values()].reduce((s, b) => s + b.clicks, 0);
  const topButton = [...buttonMap.values()].sort((a, b) => b.clicks - a.clicks)[0];
  const topProduct = products[0];
  const topCountry = [...countryMap.entries()].sort((a, b) => b[1] - a[1])[0];
  const topCountryObj = topCountry ? { country: topCountry[0], visitors: topCountry[1] } : undefined;

  const heuristicInsights = buildHeuristicInsights({
    views,
    clicks,
    sessions,
    scroll75,
    products,
    topButton: topButton ? { label: topButton.label, clicks: topButton.clicks } : undefined,
    totalButtonClicks,
    topCountry: topCountryObj,
  });

  const baseSummary = `Last 7 days: ${views} views, ${clicks} clicks (CTR ${ctr}%), ${sessions} tracked sessions.`;
  let summary = baseSummary;
  let insights: Insight[] = heuristicInsights;
  let source: "heuristic" | "openrouter" = "heuristic";

  if (isOpenRouterConfigured()) {
    const SYSTEM = `You are an expert growth analyst for Link-in-bio stores (Bilva).\n\nReturn JSON ONLY. No markdown.\n\nSchema:\n{\n  \"summary\": string,\n  \"insights\": Array<{\n    \"kind\": string, // short snake_case\n    \"title\": string,\n    \"message\": string,\n    \"action\"?: string,\n    \"impact\": \"low\"|\"medium\"|\"high\"\n  }>\n}\n\nRules:\n- Use only the provided data. If data is missing, say \"not enough data\".\n- Make insights specific and actionable.\n- Prefer 4-6 insights.\n- Keep summary 1-2 sentences, metrics first.\n- Never mention OpenAI. Never mention internal code.\n`;

    const payload = {
      store: {
        title: store.title,
        slug: store.slug,
        storeKind: store.storeKind ?? "mixed",
        headline: store.headline ?? null,
        bio: store.bio ?? null,
        published: store.published,
      },
      period: { periodStart, periodEnd },
      traffic: { views, clicks, ctr },
      heatmap: {
        sessions,
        scroll75: sessions > 0 ? Math.round((scroll75 / sessions) * 100) : null,
        devices: { mobile: deviceMobile, desktop: deviceDesktop, tablet: deviceTablet },
        topButtons: [...buttonMap.values()]
          .sort((a, b) => b.clicks - a.clicks)
          .slice(0, 8),
        topCountries: [...countryMap.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([country, visitors]) => ({ country, visitors })),
      },
      links: (store.links ?? [])
        .slice()
        .sort((a, b) => (b.clicks ?? 0) - (a.clicks ?? 0))
        .slice(0, 10)
        .map((l) => ({ label: l.label, clicks: l.clicks ?? 0, active: l.active ?? true, url: l.url })),
      products: products.slice(0, 10).map((p) => ({
        title: p.title,
        kind: p.type,
        published: p.published ?? false,
        salesCount: p.salesCount ?? 0,
        revenueUSD: Math.round(p.revenueUSD ?? 0),
        priceUSD: p.priceUSD ?? null,
      })),
    };

    const USER = `Analyze this Linkme store data and propose the next actions for growth and conversion.\n\nData (JSON):\n${JSON.stringify(payload).slice(0, 14000)}`;

    try {
      const raw = await callOpenRouterJson(SYSTEM, USER);
      const parsed = AiOutputSchema.safeParse(JSON.parse(stripJsonFence(raw)));
      if (parsed.success) {
        summary = parsed.data.summary;
        insights = parsed.data.insights.slice(0, 6);
        source = "openrouter";
      } else {
        logger.warn("[store ai advisor] OpenRouter JSON schema mismatch; using heuristic", {
          issues: parsed.error.issues.slice(0, 3).map((i) => i.message),
        });
      }
    } catch (err) {
      logger.warn("[store ai advisor] OpenRouter failed; using heuristic", {
        err: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const doc = await StoreAiInsightModel.create({
    storeId: store._id,
    userId: store.userId,
    periodStart,
    periodEnd,
    summary,
    insights: insights.slice(0, 6),
    source,
  });
  return doc.toObject();
}
