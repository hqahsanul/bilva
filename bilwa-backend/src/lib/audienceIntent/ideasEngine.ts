import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import type { AudienceIntentOutput } from "./engine.js";

export type IntentIdea = {
  title: string;
  description: string;
  format: string;
  hook: string;
  platform: string;
  ideaType: "content" | "faq" | "monetization" | "collaboration";
};

function label(topic: string) {
  return topic.replace(/_/g, " ");
}

export function generateDeterministicIntentIdeas(intent: Pick<AudienceIntentOutput, "topic" | "displayName" | "category" | "needSummary">): IntentIdea[] {
  const t = label(intent.topic || intent.displayName);
  const base: IntentIdea[] = [
    {
      title: `${t} for Beginners`,
      description: `Cover fundamentals your audience keeps asking about: ${intent.needSummary}`,
      format: "Long-form tutorial",
      hook: `Still confused about ${t}? Start here.`,
      platform: "youtube",
      ideaType: "content",
    },
    {
      title: `${t} — Quick Answers`,
      description: "Short clips answering the most repeated questions from comments.",
      format: "Short-form",
      hook: `Here's ${t} explained in under 60 seconds.`,
      platform: "instagram",
      ideaType: "content",
    },
    {
      title: `${t} Deep Dive`,
      description: "Advanced walkthrough for viewers who already know the basics.",
      format: "Long-form tutorial",
      hook: `I wish someone had explained ${t} this way.`,
      platform: "youtube",
      ideaType: "content",
    },
    {
      title: `Common ${t} Mistakes`,
      description: "Problem-solving format addressing confusion in your comment threads.",
      format: "Short-form",
      hook: `Stop making this ${t} mistake.`,
      platform: "tiktok",
      ideaType: "content",
    },
    {
      title: `${t} FAQ`,
      description: "Pinned comment or carousel answering recurring questions.",
      format: "FAQ / Carousel",
      hook: `You asked — here are the top answers about ${t}.`,
      platform: "instagram",
      ideaType: "faq",
    },
  ];

  if (intent.category === "commercial_intent") {
    base.unshift({
      title: `${t} Buyer's Guide`,
      description: "Affiliate-friendly recommendation post driven by purchase-intent comments.",
      format: "Short-form",
      hook: `Where to buy ${t} — honest creator picks.`,
      platform: "youtube",
      ideaType: "monetization",
    });
  }

  if (intent.category === "relationship") {
    base.unshift({
      title: `Collab series: ${t}`,
      description: "Partner with a complementary creator on a co-produced piece.",
      format: "Collaboration",
      hook: `We teamed up to cover ${t} properly.`,
      platform: "youtube",
      ideaType: "collaboration",
    });
  }

  return base.slice(0, 6);
}

export async function generateIntentIdeas(
  intent: Pick<
    AudienceIntentOutput,
    "topic" | "displayName" | "category" | "needSummary" | "representativeEvidence" | "signalCount"
  >,
): Promise<{ ideas: IntentIdea[]; source: "heuristic" | "openrouter" }> {
  const fallback = generateDeterministicIntentIdeas(intent);

  if (!env.OPENROUTER_API_KEY?.trim() || !env.OPENROUTER_MODEL?.trim()) {
    return { ideas: fallback, source: "heuristic" };
  }

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL.trim(),
        messages: [
          {
            role: "system",
            content:
              'Generate content ideas from aggregated audience intent evidence. Output valid JSON only: { "ideas": [{ "title": string, "description": string, "format": string, "hook": string, "platform": "youtube"|"instagram"|"tiktok", "ideaType": "content"|"faq"|"monetization"|"collaboration" }] }. Max 5 ideas. Hooks must be scroll-stopping. Do not invent metrics.',
          },
          {
            role: "user",
            content: JSON.stringify({
              topic: intent.topic,
              displayName: intent.displayName,
              category: intent.category,
              needSummary: intent.needSummary,
              signalCount: intent.signalCount,
              evidence: intent.representativeEvidence.slice(0, 5),
            }),
          },
        ],
        temperature: 0.4,
        max_tokens: 900,
      }),
    });

    if (response.ok) {
      const json: any = await response.json();
      const raw = json.choices?.[0]?.message?.content?.trim() || "";
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (Array.isArray(parsed.ideas) && parsed.ideas.length > 0) {
          return {
            ideas: parsed.ideas.slice(0, 6).map((i: any) => ({
              title: String(i.title || ""),
              description: String(i.description || ""),
              format: String(i.format || "Short-form"),
              hook: String(i.hook || ""),
              platform: String(i.platform || "youtube"),
              ideaType: (i.ideaType || "content") as IntentIdea["ideaType"],
            })),
            source: "openrouter",
          };
        }
      }
    }
  } catch (err) {
    logger.warn("[audienceIntent] idea generation failed, using heuristic", {
      err: err instanceof Error ? err.message : String(err),
    });
  }

  return { ideas: fallback, source: "heuristic" };
}
