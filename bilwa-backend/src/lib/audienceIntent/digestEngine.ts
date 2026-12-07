import type { AudienceIntentOutput } from "./engine.js";

export type WeeklyAudienceDigest = {
  title: string;
  periodLabel: string;
  totalInteractionsAnalyzed: number;
  topIntents: Array<{
    rank: number;
    displayName: string;
    signalCount: number;
    growthRate: number;
    priorityLevel: string;
    businessValueScore: number;
    lifecycleStatus: string;
  }>;
  recommendedActions: Array<{
    intentName: string;
    actionTitle: string;
    actionType: string;
    priority: string;
  }>;
  risks: Array<{
    displayName: string;
    signalCount: number;
    growthRate: number;
  }>;
  commercialHighlights: Array<{
    displayName: string;
    businessValueScore: number;
    signalCount: number;
  }>;
  narrative: string;
  generatedAt: string;
};

export function buildWeeklyAudienceDigest(
  intents: AudienceIntentOutput[],
  totalComments: number,
): WeeklyAudienceDigest {
  const sorted = [...intents].sort((a, b) => b.priorityScore - a.priorityScore);
  const topIntents = sorted.slice(0, 5).map((intent, idx) => ({
    rank: idx + 1,
    displayName: intent.displayName,
    signalCount: intent.signalCount,
    growthRate: intent.growthRate,
    priorityLevel: intent.priorityLevel,
    businessValueScore: intent.businessValueScore,
    lifecycleStatus: intent.lifecycleStatus,
  }));

  const recommendedActions = sorted
    .flatMap((intent) =>
      intent.actions
        .filter((a) => a.status === "open")
        .slice(0, 1)
        .map((a) => ({
          intentName: intent.displayName,
          actionTitle: a.title,
          actionType: a.actionType,
          priority: a.priority,
        })),
    )
    .slice(0, 6);

  const risks = sorted
    .filter((i) => i.category === "problem_risk")
    .slice(0, 3)
    .map((i) => ({
      displayName: i.displayName,
      signalCount: i.signalCount,
      growthRate: i.growthRate,
    }));

  const commercialHighlights = sorted
    .filter((i) => i.category === "commercial_intent")
    .sort((a, b) => b.businessValueScore - a.businessValueScore)
    .slice(0, 3)
    .map((i) => ({
      displayName: i.displayName,
      businessValueScore: i.businessValueScore,
      signalCount: i.signalCount,
    }));

  const lines = [
    `YOUR AUDIENCE THIS WEEK`,
    ``,
    `${totalComments.toLocaleString()} interactions analyzed`,
    ``,
    `TOP INTENTS`,
    ...topIntents.map(
      (i) =>
        `${i.rank}. ${i.displayName} — ${i.signalCount} signals, ${i.growthRate >= 0 ? "+" : ""}${i.growthRate}%, ${i.priorityLevel.toUpperCase()}`,
    ),
  ];

  if (recommendedActions.length > 0) {
    lines.push(``, `RECOMMENDED ACTIONS`);
    recommendedActions.forEach((a, idx) => {
      lines.push(`${idx + 1}. ${a.actionTitle} (${a.intentName})`);
    });
  }

  if (risks.length > 0) {
    lines.push(``, `RISKS`);
    risks.forEach((r) => lines.push(`• ${r.displayName}: ${r.signalCount} signals (+${r.growthRate}%)`));
  }

  return {
    title: "YOUR AUDIENCE THIS WEEK",
    periodLabel: "Last 7 days",
    totalInteractionsAnalyzed: totalComments,
    topIntents,
    recommendedActions,
    risks,
    commercialHighlights,
    narrative: lines.join("\n"),
    generatedAt: new Date().toISOString(),
  };
}
