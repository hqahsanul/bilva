import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { classifyCommentIntent, extractTopicFromText } from "./nlp.js";

export type CommentPlatform = "instagram" | "youtube" | "tiktok" | "csv";

export type NormalizedCommentInput = {
  id: string;
  platform: CommentPlatform;
  platformCommentId?: string;
  contentId?: string;
  authorId: string;
  text: string;
  likes: number;
  replyCount?: number;
  publishedAt: string;
  parentCommentId?: string | null;
};

export type ClassifiedComment = NormalizedCommentInput & {
  normalizedText: string;
  language: string;
  isSpam: boolean;
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  intent: string;
  intents: string[];
  topics: string[];
  entities: string[];
  priority: "high" | "medium" | "low";
  priorityReasons: string[];
  confidence: number;
};

export type CommentClusterResult = {
  id: string;
  clusterType: "content_request" | "question" | "complaint" | "purchase_intent" | "brand_mention" | "collaboration";
  name: string;
  description: string;
  topic: string;
  commentCount: number;
  uniqueUserCount: number;
  affectedPostsCount: number;
  growthRate: number;
  intelligenceScore: number;
  priority: "high" | "medium" | "low";
  confidence: number;
  representativeComments: string[];
  commentIds: string[];
  scores: {
    demand: number;
    growth: number;
    uniqueUsers: number;
    engagement: number;
    recency: number;
    confidence: number;
  };
};

export type OverviewStats = {
  totalComments: number;
  analyzedComments: number;
  spamFiltered: number;
  sentiment: {
    positive: number;
    neutral: number;
    negative: number;
    mixed: number;
    positivePct: number;
    neutralPct: number;
    negativePct: number;
  };
  intentCounts: {
    questions: number;
    contentRequests: number;
    complaints: number;
    purchaseIntent: number;
    praise: number;
    collaborationRequests: number;
  };
  highPriorityCount: number;
  topTopics: Array<{ topic: string; count: number }>;
  lastAnalyzedAt: string | null;
};

export type AiSummaryInput = {
  totalComments: number;
  sentiment: { positive: number; neutral: number; negative: number };
  topRequests: Array<{ topic: string; count: number; uniqueUsers: number }>;
  topComplaints: Array<{ topic: string; count: number }>;
  purchaseIntent: number;
  highPriority: number;
  evidenceComments?: Array<{
    text: string;
    authorId?: string;
    intent?: string;
    sentiment?: string;
    likes?: number;
  }>;
};

const SPAM_PATTERNS = [
  /https?:\/\/[^\s]{10,}/gi,
  /check out my (channel|profile|page)/i,
  /subscribe to/i,
  /(buy|sell) (followers|likes|views)/i,
  /dm me for/i,
  /crypto (giveaway|airdrop)/i,
];

const PURCHASE_PATTERNS = [
  /where (can|do) (i|we) buy/i,
  /how much (is|does|cost)/i,
  /do you have a link/i,
  /affiliate link/i,
  /discount code/i,
  /available in/i,
  /where to get/i,
  /price of/i,
];

const COLLAB_PATTERNS = [
  /collaborat/i,
  /partner with/i,
  /sponsor(ed)? (me|us|my)/i,
  /brand deal/i,
  /work together/i,
];

const BRAND_ENTITIES = [
  "Nike", "Apple", "Samsung", "OpenAI", "Adobe", "Google", "Microsoft",
  "Sony", "Canon", "Notion", "Figma", "Shopify", "Amazon", "Tesla",
];

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

function detectLanguage(text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[\u0400-\u04FF]/.test(text)) return "ru";
  return "en";
}

function isSpamComment(text: string, seenTexts: Map<string, number>): boolean {
  const normalized = normalizeText(text);
  if (normalized.length < 2) return true;
  if (SPAM_PATTERNS.some((p) => p.test(text))) return true;

  const count = (seenTexts.get(normalized) || 0) + 1;
  seenTexts.set(normalized, count);
  if (count >= 3) return true;

  const linkCount = (text.match(/https?:\/\//gi) || []).length;
  if (linkCount >= 2) return true;

  return false;
}

function detectSentiment(text: string): ClassifiedComment["sentiment"] {
  const t = text.toLowerCase();
  const positive = /(love|amazing|great|awesome|best|favorite|fire|goat|thank|helpful|perfect|excellent)/i.test(t);
  const negative = /(disappointed|bad|worst|issue|bug|fail|hate|terrible|awful|broken|confused|frustrated)/i.test(t);

  if (positive && negative) return "mixed";
  if (positive) return "positive";
  if (negative) return "negative";
  return "neutral";
}

function detectPurchaseIntent(text: string): boolean {
  return PURCHASE_PATTERNS.some((p) => p.test(text));
}

function detectCollaboration(text: string): boolean {
  return COLLAB_PATTERNS.some((p) => p.test(text));
}

function extractEntities(text: string): string[] {
  const found: string[] = [];
  for (const brand of BRAND_ENTITIES) {
    if (new RegExp(`\\b${brand}\\b`, "i").test(text)) found.push(brand);
  }
  return found;
}

function computePriority(
  intent: string,
  intents: string[],
  sentiment: string,
  likes: number,
  entities: string[],
): { priority: "high" | "medium" | "low"; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;

  if (intents.includes("collaboration_request") || intent === "collaboration_request") {
    score += 40;
    reasons.push("Collaboration request");
  }
  if (intents.includes("purchase_intent") || intent === "purchase_intent") {
    score += 30;
    reasons.push("Purchase intent");
  }
  if (intent === "content_request") {
    score += 20;
    reasons.push("Content request");
  }
  if (intent === "complaint" && sentiment === "negative") {
    score += 25;
    reasons.push("Strong complaint");
  }
  if (entities.length > 0) {
    score += 15;
    reasons.push(`Brand mention: ${entities[0]}`);
  }
  if (likes >= 20) {
    score += 10;
    reasons.push("High engagement");
  }

  if (score >= 40) return { priority: "high", reasons };
  if (score >= 20) return { priority: "medium", reasons };
  return { priority: "low", reasons };
}

export function preprocessAndClassifyComments(
  comments: NormalizedCommentInput[],
): ClassifiedComment[] {
  const seenTexts = new Map<string, number>();
  const results: ClassifiedComment[] = [];

  for (const comment of comments) {
    const normalizedText = normalizeText(comment.text);
    const spam = isSpamComment(comment.text, seenTexts);
    const baseIntent = classifyCommentIntent(comment.text);
    const intents: string[] = [baseIntent];

    if (detectPurchaseIntent(comment.text) && !intents.includes("purchase_intent")) {
      intents.push("purchase_intent");
    }
    if (detectCollaboration(comment.text) && !intents.includes("collaboration_request")) {
      intents.push("collaboration_request");
    }
    if (spam && !intents.includes("spam")) intents.push("spam");

    const sentiment = detectSentiment(comment.text);
    const topic = extractTopicFromText(comment.text);
    const topics = topic ? [topic] : [];
    const entities = extractEntities(comment.text);

    let intent: string = baseIntent;
    if (intents.includes("purchase_intent")) intent = "purchase_intent";
    else if (intents.includes("collaboration_request")) intent = "collaboration_request";
    else if (spam) intent = "spam";

    const { priority, reasons } = computePriority(intent, intents, sentiment, comment.likes, entities);

    results.push({
      ...comment,
      normalizedText,
      language: detectLanguage(comment.text),
      isSpam: spam,
      sentiment,
      intent,
      intents,
      topics,
      entities,
      priority,
      priorityReasons: reasons,
      confidence: spam ? 0.95 : 0.88,
    });
  }

  return results;
}

type ClusterBucket = {
  key: string;
  clusterType: CommentClusterResult["clusterType"];
  name: string;
  topic: string;
  comments: ClassifiedComment[];
  uniqueUsers: Set<string>;
  contentIds: Set<string>;
  recentCount: number;
  previousCount: number;
  totalEngagement: number;
};

function getClusterKey(comment: ClassifiedComment): { key: string; type: CommentClusterResult["clusterType"]; name: string } | null {
  if (comment.isSpam || comment.intent === "spam") return null;

  const topic = comment.topics[0] || extractTopicFromText(comment.text);

  if (comment.intent === "content_request" || comment.intents.includes("content_request")) {
    return { key: `req:${topic}`, type: "content_request", name: `${topic} Tutorial / Content Request` };
  }
  if (comment.intent === "question" || comment.intents.includes("question")) {
    return { key: `q:${topic}`, type: "question", name: topic };
  }
  if (comment.intent === "complaint" || comment.intents.includes("complaint")) {
    return { key: `cmp:${topic}`, type: "complaint", name: `${topic} Issue` };
  }
  if (comment.intent === "purchase_intent" || comment.intents.includes("purchase_intent")) {
    return { key: `pi:${topic}`, type: "purchase_intent", name: "Product / Link Requests" };
  }
  if (comment.intent === "collaboration_request" || comment.intents.includes("collaboration_request")) {
    return { key: "collab", type: "collaboration", name: "Collaboration Requests" };
  }
  if (comment.entities.length > 0) {
    return { key: `brand:${comment.entities[0]}`, type: "brand_mention", name: comment.entities[0]! };
  }

  return null;
}

function computeGrowthRate(recent: number, previous: number): number {
  if (previous === 0) return recent > 0 ? 100 : 0;
  return Math.round(((recent - previous) / previous) * 100);
}

function computeIntelligenceScore(bucket: ClusterBucket): CommentClusterResult["scores"] {
  const demand = Math.min(100, Math.round(bucket.comments.length * 1.8 + bucket.uniqueUsers.size * 2));
  const growth = Math.min(100, Math.max(0, 50 + computeGrowthRate(bucket.recentCount, bucket.previousCount) / 2));
  const uniqueUsers = Math.min(100, Math.round(bucket.uniqueUsers.size * 2.5));
  const avgEngagement = bucket.comments.length > 0 ? bucket.totalEngagement / bucket.comments.length : 0;
  const engagement = Math.min(100, Math.round(avgEngagement * 3));
  const recencyRatio = bucket.comments.length > 0 ? bucket.recentCount / bucket.comments.length : 0;
  const recency = Math.min(100, Math.round(40 + recencyRatio * 60));
  const confidence = Math.min(100, Math.round(55 + Math.min(45, bucket.uniqueUsers.size * 1.5)));

  return { demand, growth, uniqueUsers, engagement, recency, confidence };
}

function scoreToPriority(score: number): "high" | "medium" | "low" {
  if (score >= 75) return "high";
  if (score >= 50) return "medium";
  return "low";
}

export function clusterClassifiedComments(comments: ClassifiedComment[]): CommentClusterResult[] {
  const now = Date.now();
  const buckets = new Map<string, ClusterBucket>();

  for (const comment of comments) {
    const clusterInfo = getClusterKey(comment);
    if (!clusterInfo) continue;

    let bucket = buckets.get(clusterInfo.key);
    if (!bucket) {
      bucket = {
        key: clusterInfo.key,
        clusterType: clusterInfo.type,
        name: clusterInfo.name,
        topic: comment.topics[0] || extractTopicFromText(comment.text),
        comments: [],
        uniqueUsers: new Set(),
        contentIds: new Set(),
        recentCount: 0,
        previousCount: 0,
        totalEngagement: 0,
      };
      buckets.set(clusterInfo.key, bucket);
    }

    bucket.comments.push(comment);
    if (comment.authorId) bucket.uniqueUsers.add(comment.authorId);
    if (comment.contentId) bucket.contentIds.add(comment.contentId);
    bucket.totalEngagement += comment.likes + (comment.replyCount || 0);

    const publishedMs = new Date(comment.publishedAt).getTime();
    if (now - publishedMs < SEVEN_DAYS_MS) bucket.recentCount++;
    else if (now - publishedMs < FOURTEEN_DAYS_MS) bucket.previousCount++;
  }

  const clusters: CommentClusterResult[] = [];

  for (const bucket of buckets.values()) {
    if (bucket.comments.length < 1) continue;

    const scores = computeIntelligenceScore(bucket);
    const intelligenceScore = Math.round(
      scores.demand * 0.3 +
        scores.growth * 0.2 +
        scores.uniqueUsers * 0.2 +
        scores.engagement * 0.1 +
        scores.recency * 0.1 +
        scores.confidence * 0.1,
    );

    const growthRate = computeGrowthRate(bucket.recentCount, bucket.previousCount);
    const representativeComments = bucket.comments
      .filter((c) => c.text.length > 10)
      .slice(0, 5)
      .map((c) => c.text.trim());

    clusters.push({
      id: `cluster_${bucket.key.replace(/[^a-z0-9]/gi, "_")}`,
      clusterType: bucket.clusterType,
      name: bucket.name,
      description: `${bucket.comments.length} mentions from ${bucket.uniqueUsers.size} unique users`,
      topic: bucket.topic,
      commentCount: bucket.comments.length,
      uniqueUserCount: bucket.uniqueUsers.size,
      affectedPostsCount: bucket.contentIds.size,
      growthRate,
      intelligenceScore,
      priority: scoreToPriority(intelligenceScore),
      confidence: scores.confidence / 100,
      representativeComments,
      commentIds: bucket.comments.map((c) => c.id),
      scores,
    });
  }

  return clusters.sort((a, b) => b.intelligenceScore - a.intelligenceScore);
}

export function computeOverview(comments: ClassifiedComment[]): OverviewStats {
  const nonSpam = comments.filter((c) => !c.isSpam);
  const sentimentCounts = { positive: 0, neutral: 0, negative: 0, mixed: 0 };

  for (const c of nonSpam) {
    sentimentCounts[c.sentiment]++;
  }

  const total = nonSpam.length || 1;
  const topicMap = new Map<string, number>();

  for (const c of nonSpam) {
    for (const t of c.topics) {
      topicMap.set(t, (topicMap.get(t) || 0) + 1);
    }
  }

  const topTopics = Array.from(topicMap.entries())
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    totalComments: comments.length,
    analyzedComments: nonSpam.length,
    spamFiltered: comments.filter((c) => c.isSpam).length,
    sentiment: {
      ...sentimentCounts,
      positivePct: Math.round((sentimentCounts.positive / total) * 100),
      neutralPct: Math.round((sentimentCounts.neutral / total) * 100),
      negativePct: Math.round((sentimentCounts.negative / total) * 100),
    },
    intentCounts: {
      questions: nonSpam.filter((c) => c.intent === "question").length,
      contentRequests: nonSpam.filter((c) => c.intent === "content_request").length,
      complaints: nonSpam.filter((c) => c.intent === "complaint").length,
      purchaseIntent: nonSpam.filter((c) => c.intent === "purchase_intent" || c.intents.includes("purchase_intent")).length,
      praise: nonSpam.filter((c) => c.intent === "praise").length,
      collaborationRequests: nonSpam.filter((c) => c.intent === "collaboration_request").length,
    },
    highPriorityCount: nonSpam.filter((c) => c.priority === "high").length,
    topTopics,
    lastAnalyzedAt: new Date().toISOString(),
  };
}

export function buildSummaryInput(
  overview: OverviewStats,
  clusters: CommentClusterResult[],
  evidenceComments: AiSummaryInput["evidenceComments"] = [],
): AiSummaryInput {
  const topRequests = clusters
    .filter((c) => c.clusterType === "content_request")
    .slice(0, 5)
    .map((c) => ({ topic: c.topic || c.name, count: c.commentCount, uniqueUsers: c.uniqueUserCount }));

  const topComplaints = clusters
    .filter((c) => c.clusterType === "complaint")
    .slice(0, 3)
    .map((c) => ({ topic: c.topic || c.name, count: c.commentCount }));

  return {
    totalComments: overview.totalComments,
    sentiment: {
      positive: overview.sentiment.positivePct / 100,
      neutral: overview.sentiment.neutralPct / 100,
      negative: overview.sentiment.negativePct / 100,
    },
    topRequests,
    topComplaints,
    purchaseIntent: overview.intentCounts.purchaseIntent,
    highPriority: overview.highPriorityCount,
    evidenceComments,
  };
}

export function generateDeterministicSummary(input: AiSummaryInput): string {
  const lines: string[] = [];

  const posPct = Math.round(input.sentiment.positive * 100);
  const negPct = Math.round(input.sentiment.negative * 100);

  if (posPct >= 50) {
    lines.push(`Your audience is primarily positive (${posPct}% positive sentiment).`);
  } else if (negPct >= 20) {
    lines.push(`Negative sentiment is elevated at ${negPct}% — review complaints for recurring issues.`);
  } else {
    lines.push(`Audience sentiment is mixed: ${posPct}% positive, ${negPct}% negative.`);
  }

  if (input.topRequests.length > 0) {
    const top = input.topRequests[0]!;
    lines.push(
      `The strongest emerging request is "${top.topic}" with ${top.count} mentions from ${top.uniqueUsers} unique people.`,
    );
  }

  if (input.topComplaints.length > 0) {
    const top = input.topComplaints[0]!;
    const mentionLabel = top.count === 1 ? "mention" : "mentions";
    lines.push(`Top complaint theme: ${top.topic} (${top.count} ${mentionLabel}).`);
  }

  if (input.purchaseIntent > 0) {
    lines.push(`There are ${input.purchaseIntent} purchase-intent comments — a monetization signal.`);
  }

  if (input.highPriority > 0) {
    lines.push(`${input.highPriority} comments flagged as high priority need your attention.`);
  }

  return lines.join("\n\n");
}

export async function generateAiSummary(input: AiSummaryInput): Promise<string> {
  const deterministic = generateDeterministicSummary(input);

  const opencodeKey = env.OPENCODE_API_KEY?.trim();
  const opencodeModel = env.OPENCODE_MODEL?.trim();
  const openrouterKey = env.OPENROUTER_API_KEY?.trim();
  const openrouterModel = env.OPENROUTER_MODEL?.trim();

  if (!opencodeKey && (!openrouterKey || !openrouterModel)) {
    return deterministic;
  }

  const request = {
    messages: [
      {
        role: "system",
        content:
          "You are an audience intelligence analyst for creators. Write a concise 3-5 sentence summary using ONLY the provided metrics and evidence comments. Never invent numbers or claim a theme without evidence. When useful, quote or paraphrase 1-3 evidence comments exactly enough for the creator to recognize them. Output plain text only.",
      },
      {
        role: "user",
        content: JSON.stringify(input),
      },
    ],
    temperature: 0.3,
    max_tokens: 400,
  };

  const providers = [
    ...(opencodeKey
      ? [
          {
            name: "OpenCode Zen",
            url: `${env.OPENCODE_BASE_URL.replace(/\/$/, "")}/chat/completions`,
            key: opencodeKey,
            model: opencodeModel,
          },
        ]
      : []),
    ...(openrouterKey && openrouterModel
      ? [
          {
            name: "OpenRouter",
            url: "https://openrouter.ai/api/v1/chat/completions",
            key: openrouterKey,
            model: openrouterModel,
          },
        ]
      : []),
  ];

  for (const provider of providers) {
    try {
      const response = await fetch(provider.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${provider.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...request, model: provider.model }),
      });

      if (response.ok) {
        const json: any = await response.json();
        const content = json.choices?.[0]?.message?.content?.trim();
        if (content && content.length > 20) return content;
      } else {
        logger.warn(`[commentIntelligence] ${provider.name} summary request failed`, {
          status: response.status,
        });
      }
    } catch (err) {
      logger.warn(`[commentIntelligence] ${provider.name} summary failed`, {
        err: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return deterministic;
}

export type AnalysisPipelineResult = {
  classified: ClassifiedComment[];
  clusters: CommentClusterResult[];
  overview: OverviewStats;
};

export function runCommentIntelligencePipeline(
  comments: NormalizedCommentInput[],
): AnalysisPipelineResult {
  const classified = preprocessAndClassifyComments(comments);
  const clusters = clusterClassifiedComments(classified);
  const overview = computeOverview(classified);
  return { classified, clusters, overview };
}
