import type { Types } from "mongoose";

export const INTENT_CATEGORIES = [
  "content_demand",
  "commercial_intent",
  "problem_risk",
  "relationship",
] as const;

export const INTENT_LIFECYCLE = [
  "NEW",
  "EMERGING",
  "RISING",
  "MATURE",
  "DECLINING",
  "ARCHIVED",
] as const;

export const GROWTH_STATUSES = ["EMERGING", "RISING", "STABLE", "DECLINING"] as const;

export const ACTION_TYPES = [
  "create_content",
  "create_faq",
  "monetization",
  "quality_action",
  "collaboration_finder",
  "brand_opportunity",
] as const;

export const ACTION_STATUSES = [
  "open",
  "useful",
  "not_useful",
  "already_covered",
  "acted_on",
  "dismissed",
] as const;

export type IntentCategory = (typeof INTENT_CATEGORIES)[number];
export type IntentLifecycle = (typeof INTENT_LIFECYCLE)[number];
export type ActionType = (typeof ACTION_TYPES)[number];

export type ClusterInput = {
  id: string;
  clusterType: string;
  name: string;
  topic: string;
  commentCount: number;
  uniqueUserCount: number;
  affectedPostsCount: number;
  growthRate: number;
  intelligenceScore: number;
  confidence: number;
  representativeComments: string[];
  commentIds: string[];
  scores?: {
    demand?: number;
    growth?: number;
    uniqueUsers?: number;
    engagement?: number;
    recency?: number;
    confidence?: number;
  };
};

export type CommentRef = {
  id: string;
  platform: string;
  authorId: string;
};

export type AudienceIntentAction = {
  actionType: ActionType;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  status: "open";
};

export type AudienceIntentOutput = {
  slug: string;
  displayName: string;
  category: IntentCategory;
  topic: string;
  description: string;
  lifecycleStatus: IntentLifecycle;
  growthStatus: (typeof GROWTH_STATUSES)[number];
  confidence: number;
  signalCount: number;
  uniquePlatformUserCount: number;
  affectedPostsCount: number;
  growthRate: number;
  demandScore: number;
  businessValueScore: number;
  priorityScore: number;
  priorityLevel: "high" | "medium" | "low";
  scoreComponents: {
    demand: number;
    growth: number;
    businessValue: number;
    creatorRelevance: number;
    recency: number;
    confidence: number;
  };
  needTitle: string;
  needSummary: string;
  platformBreakdown: Array<{ platform: string; count: number }>;
  clusterIds: string[];
  commentIds: string[];
  representativeEvidence: string[];
  actions: AudienceIntentAction[];
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

function normalizeTopic(topic: string, fallback: string): string {
  const raw = (topic || fallback || "general").trim();
  return raw.replace(/\s+/g, " ").slice(0, 80);
}

const TOPIC_SYNONYMS: Record<string, string> = {
  ai: "artificial_intelligence",
  ml: "machine_learning",
  js: "javascript",
  ts: "typescript",
  ui: "user_interface",
  ux: "user_experience",
  seo: "search_engine_optimization",
  gpu: "graphics_processing",
  cpu: "processor",
};

const FILLER_WORDS = new Set([
  "how",
  "to",
  "the",
  "a",
  "an",
  "about",
  "learn",
  "buy",
  "get",
  "where",
  "what",
  "why",
  "when",
  "issues",
  "issue",
  "tips",
  "tutorial",
  "guide",
  "please",
  "more",
  "need",
  "want",
]);

function canonicalTopicKey(topic: string, fallback: string): string {
  const raw = normalizeTopic(topic, fallback).toLowerCase();
  const tokens = raw
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !FILLER_WORDS.has(token))
    .map((token) => TOPIC_SYNONYMS[token] || token);
  const canonical = tokens.join(" ") || raw;
  return slugify(canonical);
}

export function mapClusterCategory(clusterType: string): IntentCategory {
  switch (clusterType) {
    case "purchase_intent":
    case "brand_mention":
      return "commercial_intent";
    case "complaint":
      return "problem_risk";
    case "collaboration":
      return "relationship";
    default:
      return "content_demand";
  }
}

function computeGrowthStatus(growthRate: number, signalCount: number): (typeof GROWTH_STATUSES)[number] {
  if (signalCount < 3) return "EMERGING";
  if (growthRate >= 50) return "RISING";
  if (growthRate <= -25) return "DECLINING";
  return "STABLE";
}

function computeLifecycle(
  signalCount: number,
  growthRate: number,
  growthStatus: (typeof GROWTH_STATUSES)[number],
): IntentLifecycle {
  if (signalCount < 3) return "NEW";
  if (growthStatus === "RISING") return "RISING";
  if (growthStatus === "DECLINING") return "DECLINING";
  if (signalCount >= 15 && Math.abs(growthRate) < 20) return "MATURE";
  return "EMERGING";
}

function computeBusinessValue(clusterTypes: string[]): number {
  const weights: Record<string, number> = {
    purchase_intent: 94,
    brand_mention: 88,
    collaboration: 78,
    complaint: 62,
    question: 58,
    content_request: 72,
  };
  let max = 40;
  for (const type of clusterTypes) {
    max = Math.max(max, weights[type] || 40);
  }
  return max;
}

function computeCreatorRelevance(signalCount: number, uniqueUsers: number, affectedPosts: number): number {
  const volume = Math.min(100, signalCount * 8);
  const users = Math.min(100, uniqueUsers * 10);
  const posts = Math.min(100, affectedPosts * 15);
  return Math.round(volume * 0.4 + users * 0.35 + posts * 0.25);
}

function computePriorityLevel(score: number): "high" | "medium" | "low" {
  if (score >= 75) return "high";
  if (score >= 50) return "medium";
  return "low";
}

function buildDisplayName(category: IntentCategory, topic: string, clusterTypes: string[]): string {
  const label = topic.replace(/_/g, " ");
  if (clusterTypes.includes("purchase_intent")) return `Buy ${label}`;
  if (clusterTypes.includes("question")) return `FAQ: ${label}`;
  if (clusterTypes.includes("complaint")) return `${label} issues`;
  if (clusterTypes.includes("collaboration")) return `Collaboration: ${label}`;
  if (clusterTypes.includes("brand_mention")) return `Brand interest: ${label}`;
  if (category === "content_demand") return `Learn ${label}`;
  return label;
}

function buildNeedSummary(
  category: IntentCategory,
  topic: string,
  signalCount: number,
  clusterTypes: string[],
): { needTitle: string; needSummary: string } {
  const label = topic.replace(/_/g, " ");
  if (clusterTypes.includes("purchase_intent")) {
    return {
      needTitle: `Purchase interest in ${label}`,
      needSummary: `Your audience is asking where to buy or get recommendations related to ${label} (${signalCount} signals).`,
    };
  }
  if (clusterTypes.includes("question")) {
    return {
      needTitle: `Repeated questions about ${label}`,
      needSummary: `Viewers keep asking about ${label}. This is a strong FAQ or pinned-comment opportunity (${signalCount} signals).`,
    };
  }
  if (clusterTypes.includes("complaint")) {
    return {
      needTitle: `Audience friction around ${label}`,
      needSummary: `Comments show recurring complaints or confusion about ${label}. Review quality or address expectations (${signalCount} signals).`,
    };
  }
  if (clusterTypes.includes("collaboration")) {
    return {
      needTitle: `Collaboration interest`,
      needSummary: `Audience or creators are signaling partnership interest related to ${label} (${signalCount} signals).`,
    };
  }
  if (clusterTypes.includes("brand_mention")) {
    return {
      needTitle: `Brand opportunity: ${label}`,
      needSummary: `Your audience is mentioning ${label} frequently — potential sponsorship or affiliate angle (${signalCount} signals).`,
    };
  }
  return {
    needTitle: `Demand for ${label} content`,
    needSummary: `Your audience collectively wants more beginner-friendly or deeper ${label} content (${signalCount} signals).`,
  };
}

function buildRecommendedActions(
  category: IntentCategory,
  topic: string,
  clusterTypes: string[],
  priority: "high" | "medium" | "low",
): AudienceIntentAction[] {
  const label = topic.replace(/_/g, " ");
  const actions: AudienceIntentAction[] = [];

  if (clusterTypes.includes("content_request") || category === "content_demand") {
    actions.push({
      actionType: "create_content",
      title: `Create content about ${label}`,
      description: `Publish a focused piece addressing repeated ${label} requests from your audience.`,
      priority,
      status: "open",
    });
  }
  if (clusterTypes.includes("question")) {
    actions.push({
      actionType: "create_faq",
      title: `Publish FAQ: ${label}`,
      description: `Answer the most repeated question in a pinned comment, FAQ post, or short video.`,
      priority,
      status: "open",
    });
  }
  if (clusterTypes.includes("purchase_intent")) {
    actions.push({
      actionType: "monetization",
      title: `Explore monetization for ${label}`,
      description: `Consider affiliate links, product recommendations, or a sponsored integration.`,
      priority: "high",
      status: "open",
    });
  }
  if (clusterTypes.includes("complaint")) {
    actions.push({
      actionType: "quality_action",
      title: `Review ${label} quality concerns`,
      description: `Investigate recurring complaints and clarify expectations in your next post.`,
      priority: priority === "low" ? "medium" : "high",
      status: "open",
    });
  }
  if (clusterTypes.includes("collaboration")) {
    actions.push({
      actionType: "collaboration_finder",
      title: `Find a collaboration partner`,
      description: `Use Collaboration Finder to identify creators that complement this audience need.`,
      priority,
      status: "open",
    });
  }
  if (clusterTypes.includes("brand_mention")) {
    actions.push({
      actionType: "brand_opportunity",
      title: `Explore brand partnership`,
      description: `Audience mentions suggest potential interest in a ${label} partnership.`,
      priority,
      status: "open",
    });
  }

  return actions.slice(0, 3);
}

function buildPlatformBreakdown(
  commentIds: string[],
  commentsById: Map<string, CommentRef>,
): Array<{ platform: string; count: number }> {
  const counts = new Map<string, number>();
  for (const id of commentIds) {
    const comment = commentsById.get(id);
    if (!comment) continue;
    counts.set(comment.platform, (counts.get(comment.platform) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count);
}

export function buildAudienceIntentsFromClusters(
  clusters: ClusterInput[],
  comments: CommentRef[],
): AudienceIntentOutput[] {
  const commentsById = new Map(comments.map((c) => [c.id, c]));
  const groups = new Map<string, ClusterInput[]>();

  for (const cluster of clusters) {
    const category = mapClusterCategory(cluster.clusterType);
    const topic = normalizeTopic(cluster.topic, cluster.name);
    const key = `${category}:${canonicalTopicKey(cluster.topic, cluster.name)}`;
    const list = groups.get(key) || [];
    list.push(cluster);
    groups.set(key, list);
  }

  const results: AudienceIntentOutput[] = [];

  for (const [, group] of groups) {
    const clusterTypes = [...new Set(group.map((g) => g.clusterType))];
    const category = mapClusterCategory(group[0].clusterType);
    const topic = normalizeTopic(
      group.map((g) => g.topic).find(Boolean) || "",
      group[0].name,
    );

    const signalCount = group.reduce((sum, g) => sum + g.commentCount, 0);
    const uniquePlatformUserCount = group.reduce((max, g) => Math.max(max, g.uniqueUserCount), 0);
    const affectedPostsCount = group.reduce((max, g) => Math.max(max, g.affectedPostsCount), 0);
    const growthRate = Math.round(group.reduce((sum, g) => sum + g.growthRate, 0) / group.length);

    const avgDemand =
      group.reduce((sum, g) => sum + (g.scores?.demand ?? g.intelligenceScore), 0) / group.length;
    const avgGrowth = group.reduce((sum, g) => sum + (g.scores?.growth ?? g.growthRate), 0) / group.length;
    const avgRecency = group.reduce((sum, g) => sum + (g.scores?.recency ?? 50), 0) / group.length;
    const avgConfidence = group.reduce((sum, g) => sum + g.confidence * 100, 0) / group.length;

    const businessValueScore = computeBusinessValue(clusterTypes);
    const creatorRelevance = computeCreatorRelevance(signalCount, uniquePlatformUserCount, affectedPostsCount);

    const demandScore = Math.round(
      Math.min(100, signalCount * 6) * 0.35 +
        uniquePlatformUserCount * 8 * 0.25 +
        avgDemand * 0.2 +
        avgRecency * 0.1 +
        avgConfidence * 0.1,
    );

    const growthScore = Math.min(100, Math.max(0, 50 + growthRate));
    const priorityScore = Math.round(
      demandScore * 0.3 +
        growthScore * 0.2 +
        businessValueScore * 0.2 +
        creatorRelevance * 0.15 +
        avgRecency * 0.1 +
        avgConfidence * 0.05,
    );

    const priorityLevel = computePriorityLevel(priorityScore);
    const growthStatus = computeGrowthStatus(growthRate, signalCount);
    const lifecycleStatus = computeLifecycle(signalCount, growthRate, growthStatus);

    const commentIds = [...new Set(group.flatMap((g) => g.commentIds))];
    const clusterIds = group.map((g) => g.id);
    const representativeEvidence = [
      ...new Set(group.flatMap((g) => g.representativeComments).filter(Boolean)),
    ].slice(0, 5);

    const { needTitle, needSummary } = buildNeedSummary(category, topic, signalCount, clusterTypes);
    const displayName = buildDisplayName(category, topic, clusterTypes);
    const slug = slugify(`${category}_${topic}`);

    results.push({
      slug,
      displayName,
      category,
      topic,
      description: `${signalCount} signals from ${uniquePlatformUserCount} unique platform users across ${affectedPostsCount} posts.`,
      lifecycleStatus,
      growthStatus,
      confidence: Math.round(avgConfidence) / 100,
      signalCount,
      uniquePlatformUserCount,
      affectedPostsCount,
      growthRate,
      demandScore,
      businessValueScore,
      priorityScore,
      priorityLevel,
      scoreComponents: {
        demand: Math.round(demandScore),
        growth: Math.round(growthScore),
        businessValue: businessValueScore,
        creatorRelevance,
        recency: Math.round(avgRecency),
        confidence: Math.round(avgConfidence),
      },
      needTitle,
      needSummary,
      platformBreakdown: buildPlatformBreakdown(commentIds, commentsById),
      clusterIds,
      commentIds,
      representativeEvidence,
      actions: buildRecommendedActions(category, topic, clusterTypes, priorityLevel),
    });
  }

  return results.sort((a, b) => b.priorityScore - a.priorityScore);
}

export type AudienceIntentOverview = {
  totalIntents: number;
  topIntent: AudienceIntentOutput | null;
  fastestGrowing: AudienceIntentOutput | null;
  highestBusinessValue: AudienceIntentOutput | null;
  biggestNegative: AudienceIntentOutput | null;
  openActions: number;
  categoryCounts: Record<IntentCategory, number>;
};

export function buildAudienceIntentOverview(intents: AudienceIntentOutput[]): AudienceIntentOverview {
  const categoryCounts: Record<IntentCategory, number> = {
    content_demand: 0,
    commercial_intent: 0,
    problem_risk: 0,
    relationship: 0,
  };

  for (const intent of intents) {
    categoryCounts[intent.category]++;
  }

  return {
    totalIntents: intents.length,
    topIntent: intents[0] || null,
    fastestGrowing: [...intents].sort((a, b) => b.growthRate - a.growthRate)[0] || null,
    highestBusinessValue: [...intents].sort((a, b) => b.businessValueScore - a.businessValueScore)[0] || null,
    biggestNegative:
      intents.filter((i) => i.category === "problem_risk").sort((a, b) => b.priorityScore - a.priorityScore)[0] ||
      null,
    openActions: intents.reduce((sum, i) => sum + i.actions.filter((a) => a.status === "open").length, 0),
    categoryCounts,
  };
}
