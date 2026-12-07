import type { Types } from "mongoose";
import {
  AudienceIntentModel,
  AudienceIntentMetricsModel,
  CommentAlertModel,
  ContentCommentModel,
  ContentGapModel,
  CrmBrandModel,
  CrmDealModel,
  CommentClusterModel,
} from "../models/index.js";
import { publish } from "../queue/rabbitmq.js";
import { Topics } from "../queue/topics.js";
import {
  buildAudienceIntentOverview,
  buildAudienceIntentsFromClusters,
  type ActionType,
  type AudienceIntentOutput,
} from "./engine.js";
import { generateIntentIdeas } from "./ideasEngine.js";
import { buildWeeklyAudienceDigest } from "./digestEngine.js";
import {
  applyPeriodGrowthToLifecycle,
  computeResolutionSnapshot,
  recordIntentMetrics,
} from "./metricsEngine.js";
import { syncIntentCollections } from "./syncCollections.js";

function buildContentRecommendation(intent: AudienceIntentOutput) {
  if (intent.category !== "content_demand" && !intent.actions.some((a) => a.actionType === "create_content")) {
    return undefined;
  }
  const label = intent.topic.replace(/_/g, " ");
  return {
    title: `Create: ${label}`,
    description: intent.needSummary,
    format: intent.priorityLevel === "high" ? "Long-form tutorial" : "Short-form",
    priority: intent.priorityLevel,
  };
}

function buildFaqOpportunity(intent: AudienceIntentOutput, clusterTypes: string[]) {
  if (!clusterTypes.includes("question") && !intent.actions.some((a) => a.actionType === "create_faq")) {
    return undefined;
  }
  return {
    question: intent.displayName.replace(/^FAQ:\s*/i, ""),
    mentionCount: intent.signalCount,
    uniqueUsers: intent.uniquePlatformUserCount,
    recommendedAction: "Create an FAQ response or pinned comment",
  };
}

export function mapAudienceIntentDoc(doc: Record<string, any>) {
  return {
    id: doc._id,
    pub_id: doc.pub_id,
    slug: doc.slug,
    displayName: doc.displayName,
    category: doc.category,
    topic: doc.topic,
    description: doc.description,
    lifecycleStatus: doc.lifecycleStatus,
    growthStatus: doc.growthStatus,
    confidence: doc.confidence,
    signalCount: doc.signalCount,
    uniquePlatformUserCount: doc.uniquePlatformUserCount,
    affectedPostsCount: doc.affectedPostsCount,
    growthRate: doc.growthRate,
    previousSignalCount: doc.previousSignalCount ?? 0,
    demandScore: doc.demandScore,
    businessValueScore: doc.businessValueScore,
    priorityScore: doc.priorityScore,
    priorityLevel: doc.priorityLevel,
    scoreComponents: doc.scoreComponents,
    needTitle: doc.needTitle,
    needSummary: doc.needSummary,
    platformBreakdown: doc.platformBreakdown || [],
    clusterIds: doc.clusterIds || [],
    commentIds: doc.commentIds || [],
    representativeEvidence: doc.representativeEvidence || [],
    actions: doc.actions || [],
    ideas: doc.ideas || [],
    ideasSource: doc.ideasSource || "",
    contentRecommendation: doc.contentRecommendation || null,
    faqOpportunity: doc.faqOpportunity || null,
    baselineSignalCount: doc.baselineSignalCount ?? 0,
    resolutionSnapshot: doc.resolutionSnapshot || null,
    linkedContentGapId: doc.linkedContentGapId || null,
    linkedCrmDealId: doc.linkedCrmDealId || null,
    firstDetectedAt: doc.firstDetectedAt,
    lastDetectedAt: doc.lastDetectedAt,
  };
}

function mergeActions(
  existing: Array<{ actionType: string; title: string; description: string; priority: string; status: string }>,
  incoming: AudienceIntentOutput["actions"],
) {
  const statusByType = new Map(existing.map((a) => [a.actionType, a.status]));
  return incoming.map((a) => ({
    ...a,
    status: (statusByType.get(a.actionType) as any) || a.status,
  }));
}

export async function persistAudienceIntents(creatorId: Types.ObjectId | string) {
  const savedClusters = await CommentClusterModel.find({ creatorId }).lean();
  if (savedClusters.length === 0) {
    await AudienceIntentModel.updateMany({ creatorId }, { $set: { lifecycleStatus: "ARCHIVED" } });
    return buildAudienceIntentOverview([]);
  }

  const commentIdSet = new Set<string>();
  for (const cluster of savedClusters) {
    for (const id of cluster.commentIds || []) commentIdSet.add(String(id));
  }

  const comments = await ContentCommentModel.find({ _id: { $in: [...commentIdSet] } })
    .select("platform authorId")
    .lean();

  const clusterInputs = savedClusters.map((cl) => ({
    id: String(cl._id),
    clusterType: cl.clusterType,
    name: cl.name,
    topic: cl.topic,
    commentCount: cl.commentCount,
    uniqueUserCount: cl.uniqueUserCount,
    affectedPostsCount: cl.affectedPostsCount,
    growthRate: cl.growthRate,
    intelligenceScore: cl.intelligenceScore,
    confidence: cl.confidence,
    representativeComments: cl.representativeComments || [],
    commentIds: (cl.commentIds || []).map(String),
    scores: cl.scores || {},
  }));

  const commentRefs = comments.map((c) => ({
    id: String(c._id),
    platform: c.platform || "csv",
    authorId: c.authorId || "",
  }));

  const built = buildAudienceIntentsFromClusters(clusterInputs, commentRefs);
  const existingDocs = await AudienceIntentModel.find({ creatorId }).lean();
  const existingBySlug = new Map(existingDocs.map((d) => [d.slug, d]));
  const activeSlugs = new Set<string>();

  for (const intent of built) {
    activeSlugs.add(intent.slug);
    const clusterTypes = [
      ...new Set(
        savedClusters
          .filter((c) => intent.clusterIds.includes(String(c._id)))
          .map((c) => c.clusterType),
      ),
    ];

    const existing = existingBySlug.get(intent.slug);
    const contentRecommendation = buildContentRecommendation(intent);
    const faqOpportunity = buildFaqOpportunity(intent, clusterTypes);

    let resolutionSnapshot = existing?.resolutionSnapshot ?? null;
    if (existing?.baselineSignalCount && existing.baselineSignalCount > 0) {
      resolutionSnapshot = computeResolutionSnapshot(
        existing.baselineSignalCount,
        existing.baselineCapturedAt || existing.updatedAt || new Date(),
        intent.signalCount,
      );
    }

    const deterministicIdeas = (await generateIntentIdeas(intent)).ideas.slice(0, 3);

    let doc = await AudienceIntentModel.findOneAndUpdate(
      { creatorId, slug: intent.slug },
      {
        $set: {
          displayName: intent.displayName,
          category: intent.category,
          topic: intent.topic,
          description: intent.description,
          confidence: intent.confidence,
          signalCount: intent.signalCount,
          uniquePlatformUserCount: intent.uniquePlatformUserCount,
          affectedPostsCount: intent.affectedPostsCount,
          demandScore: intent.demandScore,
          businessValueScore: intent.businessValueScore,
          priorityScore: intent.priorityScore,
          priorityLevel: intent.priorityLevel,
          scoreComponents: intent.scoreComponents,
          needTitle: intent.needTitle,
          needSummary: intent.needSummary,
          platformBreakdown: intent.platformBreakdown,
          clusterIds: intent.clusterIds,
          commentIds: intent.commentIds,
          representativeEvidence: intent.representativeEvidence,
          actions: mergeActions(existing?.actions || [], intent.actions),
          contentRecommendation: contentRecommendation || {},
          faqOpportunity: faqOpportunity || {},
          resolutionSnapshot: resolutionSnapshot || {},
          lastDetectedAt: new Date(),
          ...(existing?.ideas?.length ? {} : { ideas: deterministicIdeas }),
        },
        $setOnInsert: {
          firstDetectedAt: new Date(),
        },
      },
      { upsert: true, new: true },
    );

    const period = await recordIntentMetrics(creatorId, doc._id, intent.slug, {
      signalCount: intent.signalCount,
      uniquePlatformUserCount: intent.uniquePlatformUserCount,
      demandScore: intent.demandScore,
      businessValueScore: intent.businessValueScore,
      priorityScore: intent.priorityScore,
    });

    const growthStatus =
      period.growthRate >= 50 && intent.signalCount >= 3
        ? "RISING"
        : period.growthRate <= -25
          ? "DECLINING"
          : intent.signalCount < 3
            ? "EMERGING"
            : "STABLE";

    const lifecycleStatus = applyPeriodGrowthToLifecycle(
      intent.signalCount,
      period.growthRate,
      growthStatus,
      new Date(),
    );

    doc.growthRate = period.growthRate;
    doc.previousSignalCount = period.previousSignalCount;
    doc.growthStatus = growthStatus;
    doc.lifecycleStatus = lifecycleStatus;
    await doc.save();
    await syncIntentCollections(doc);
  }

  await AudienceIntentModel.updateMany(
    { creatorId, slug: { $nin: [...activeSlugs] }, lifecycleStatus: { $ne: "ARCHIVED" } },
    { $set: { lifecycleStatus: "ARCHIVED" } },
  );

  const all = await AudienceIntentModel.find({ creatorId, lifecycleStatus: { $ne: "ARCHIVED" } })
    .sort({ priorityScore: -1 })
    .lean();

  return buildAudienceIntentOverview(all.map(mapAudienceIntentDoc) as any);
}

export async function getIntentEvidence(creatorId: Types.ObjectId | string, intentId: string) {
  const intent = await AudienceIntentModel.findOne({
    creatorId,
    $or: [{ _id: intentId }, { pub_id: intentId }],
  }).lean();
  if (!intent) return null;

  const comments =
    intent.commentIds?.length > 0
      ? await ContentCommentModel.find({ _id: { $in: intent.commentIds }, creatorId, isSpam: false })
          .sort({ publishedAt: -1 })
          .lean()
      : [];

  return {
    intent: mapAudienceIntentDoc(intent),
    comments: comments.map((c) => ({
      id: c._id,
      pub_id: c.pub_id,
      text: c.text,
      authorId: c.authorId,
      platform: c.platform,
      likes: c.likes,
      sentiment: c.sentiment,
      topic: c.topic,
      publishedAt: c.publishedAt,
    })),
  };
}

export async function generateIdeasForIntent(creatorId: Types.ObjectId | string, intentId: string) {
  const intent = await AudienceIntentModel.findOne({
    creatorId,
    $or: [{ _id: intentId }, { pub_id: intentId }],
  });
  if (!intent) return null;

  const { ideas, source } = await generateIntentIdeas({
    topic: intent.topic,
    displayName: intent.displayName,
    category: intent.category,
    needSummary: intent.needSummary,
    representativeEvidence: intent.representativeEvidence || [],
    signalCount: intent.signalCount,
  });

  intent.ideas = ideas as any;
  intent.ideasSource = source;
  await intent.save();
  await syncIntentCollections(intent);

  return { intent: mapAudienceIntentDoc(intent.toObject()), ideas, source };
}

export async function getWeeklyDigest(creatorId: Types.ObjectId | string) {
  const [intents, totalComments] = await Promise.all([
    AudienceIntentModel.find({ creatorId, lifecycleStatus: { $ne: "ARCHIVED" } })
      .sort({ priorityScore: -1 })
      .lean(),
    ContentCommentModel.countDocuments({ creatorId, isSpam: false }),
  ]);

  return buildWeeklyAudienceDigest(intents.map(mapAudienceIntentDoc) as any, totalComments);
}

export async function getFaqOpportunities(creatorId: Types.ObjectId | string) {
  const intents = await AudienceIntentModel.find({
    creatorId,
    lifecycleStatus: { $ne: "ARCHIVED" },
    "faqOpportunity.question": { $ne: "" },
  })
    .sort({ "faqOpportunity.mentionCount": -1 })
    .lean();

  return intents.map((i) => ({
    intentId: i._id,
    intentPubId: i.pub_id,
    displayName: i.displayName,
    ...i.faqOpportunity,
    priorityLevel: i.priorityLevel,
  }));
}

export async function pushIntentToContentGap(creatorId: Types.ObjectId | string, intentId: string) {
  const intent = await AudienceIntentModel.findOne({
    creatorId,
    $or: [{ _id: intentId }, { pub_id: intentId }],
  });
  if (!intent) return null;
  if (intent.linkedContentGapId) {
    const existing = await ContentGapModel.findById(intent.linkedContentGapId).lean();
    if (existing) return { gap: existing, alreadyExists: true };
  }

  const hook =
    intent.ideas?.[0]?.hook ||
    intent.contentRecommendation?.title ||
    `Your audience wants more about ${intent.topic}`;

  const gap = await ContentGapModel.create({
    creatorId,
    topic: intent.topic || intent.displayName,
    gapType: intent.category === "commercial_intent" ? "topic_adjacency" : "audience_request",
    priority: intent.priorityLevel,
    opportunityScore: intent.priorityScore,
    demandScore: intent.demandScore,
    coverageScore: Math.max(0, 100 - intent.demandScore),
    confidenceScore: Math.round(intent.confidence * 100),
    evidence: {
      requestCount: intent.signalCount,
      uniqueRequesters: intent.uniquePlatformUserCount,
      representativeComments: intent.representativeEvidence || [],
    },
    recommendation: {
      title: intent.contentRecommendation?.title || intent.needTitle,
      preferredFormat: intent.contentRecommendation?.format || "Reel / Short",
      hook,
      reason: intent.needSummary,
      type: "audience_intent",
    },
    sourceAudienceIntentId: intent._id,
  });

  intent.linkedContentGapId = gap._id;
  await intent.save();

  return { gap, alreadyExists: false };
}

export async function pushIntentToCrmOpportunity(creatorId: Types.ObjectId | string, intentId: string) {
  const intent = await AudienceIntentModel.findOne({
    creatorId,
    $or: [{ _id: intentId }, { pub_id: intentId }],
  });
  if (!intent) return null;
  if (intent.category !== "commercial_intent") {
    return { error: "not_commercial" as const };
  }
  if (intent.linkedCrmDealId) {
    const deal = await CrmDealModel.findById(intent.linkedCrmDealId).lean();
    if (deal) return { deal, alreadyExists: true };
  }

  const brandName = intent.topic.replace(/_/g, " ") || intent.displayName;
  let brand = await CrmBrandModel.findOne({
    creatorId,
    companyName: new RegExp(`^${brandName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  });
  if (!brand) {
    brand = await CrmBrandModel.create({
      creatorId,
      companyName: brandName,
      partnerType: "brand",
      source: "audience_intent",
      notes: intent.needSummary,
    });
  }

  const deal = await CrmDealModel.create({
    creatorId,
    brandId: brand._id,
    title: `Opportunity: ${intent.displayName}`,
    stage: "lead",
    estimatedValue: Math.round(intent.businessValueScore * 50),
    notes: `${intent.needSummary}\n\nSignals: ${intent.signalCount} | Business value: ${intent.businessValueScore}/100`,
    deliverables: intent.actions.filter((a) => a.actionType === "monetization").map((a) => a.title),
  });

  intent.linkedCrmDealId = deal._id;
  await intent.save();

  return { deal, brand, alreadyExists: false };
}

export function getCollaborationFinderPrefill(intent: Record<string, any>) {
  return {
    goal: "content_collaboration",
    topic: intent.topic || intent.displayName,
    searchHint: intent.needSummary,
    audienceIntentId: intent.id || intent._id,
    audienceIntentPubId: intent.pub_id,
  };
}

export async function captureIntentBaseline(creatorId: Types.ObjectId | string, intentPubId: string) {
  const intent = await AudienceIntentModel.findOne({ creatorId, pub_id: intentPubId });
  if (!intent) return null;
  intent.baselineSignalCount = intent.signalCount;
  intent.baselineCapturedAt = new Date();
  intent.resolutionSnapshot = computeResolutionSnapshot(
    intent.signalCount,
    new Date(),
    intent.signalCount,
  ) as any;
  await intent.save();
  return mapAudienceIntentDoc(intent.toObject());
}

export async function evaluateIntentAlerts(
  creatorId: Types.ObjectId | string,
): Promise<
  Array<{
    type: string;
    title: string;
    message: string;
    threshold: number;
    actualValue: number;
    meta?: Record<string, unknown>;
  }>
> {
  const intents = await AudienceIntentModel.find({
    creatorId,
    lifecycleStatus: { $in: ["RISING", "EMERGING"] },
    growthRate: { $gte: 40 },
    signalCount: { $gte: 3 },
  })
    .sort({ growthRate: -1 })
    .limit(3)
    .lean();

  return intents.map((i) => ({
    type: "intent_rising",
    title: "Audience intent rising",
    message: `"${i.displayName}" grew to ${i.signalCount} signals (${i.growthRate >= 0 ? "+" : ""}${i.growthRate}%).`,
    threshold: 40,
    actualValue: i.growthRate,
    meta: { intentPubId: i.pub_id, topic: i.topic },
  }));
}

export async function getIntentMetricsHistory(creatorId: Types.ObjectId | string, intentId: string) {
  const intent = await AudienceIntentModel.findOne({
    creatorId,
    $or: [{ _id: intentId }, { pub_id: intentId }],
  }).lean();
  if (!intent) return null;

  const metrics = await AudienceIntentMetricsModel.find({ creatorId, slug: intent.slug })
    .sort({ periodEnd: -1 })
    .limit(12)
    .lean();

  return { intent: mapAudienceIntentDoc(intent), metrics };
}

export async function queueAudienceIntentAggregation(creatorId: Types.ObjectId | string) {
  await publish(Topics.IntentAggregate, { creatorId: String(creatorId) });
}

export async function persistIntentAlerts(creatorId: Types.ObjectId | string) {
  const intentAlerts = await evaluateIntentAlerts(creatorId);
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  for (const alert of intentAlerts) {
    const existing = await CommentAlertModel.findOne({
      creatorId,
      type: alert.type,
      status: "open",
      triggeredAt: { $gte: dayAgo },
      "meta.intentPubId": alert.meta?.intentPubId,
    });
    if (!existing) {
      await CommentAlertModel.create({ creatorId, ...alert, status: "open" });
    }
  }
}

export async function updateIntentActionStatus(
  creatorId: Types.ObjectId | string,
  intentId: string,
  actionType: ActionType,
  status: string,
) {
  const intent = await AudienceIntentModel.findOne({
    creatorId,
    $or: [{ _id: intentId }, { pub_id: intentId }],
  });
  if (!intent) return null;

  const action = intent.actions?.find((row) => row.actionType === actionType);
  if (!action) return null;

  action.status = status as any;
  await intent.save();
  await syncIntentCollections(intent);

  if (status === "acted_on" || status === "already_covered") {
    await captureIntentBaseline(creatorId, intent.pub_id);
  }

  return mapAudienceIntentDoc(intent.toObject());
}
