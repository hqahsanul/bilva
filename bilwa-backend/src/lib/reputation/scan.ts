import type { Types } from "mongoose";
import {
  ReputationMentionModel,
  ReputationAlertModel,
} from "../models/index.js";
import { allConnectors } from "../socialListening/connectors/index.js";
import { applySentiment } from "../socialListening/sentiment.js";
import { computeInfluence } from "../socialListening/util.js";
import type { Mention, ConnectorContext } from "../socialListening/types.js";
import { logger } from "../logger/index.js";

const PER_CONNECTOR_LIMIT = 20;
const SINCE_DAYS = 14;

/**
 * Runs all configured connectors for a keyword query, deduplicates against
 * existing mentions, scores sentiment, and bulk-inserts new ones.
 */
export async function scanAndStoreReputation(
  creatorId: Types.ObjectId | string,
  monitorId: Types.ObjectId | string,
  keyword: string,
  extraKeywords: string,
): Promise<{ stored: number; alerts: number }> {
  const query = [keyword, extraKeywords].filter(Boolean).join(" ").slice(0, 200);
  const keywords = [keyword, ...extraKeywords.split(/[,\s]+/)]
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 8);

  const ctx: ConnectorContext = {
    query,
    keywords,
    brandName: keyword,
    limit: PER_CONNECTOR_LIMIT,
    sinceDays: SINCE_DAYS,
  };

  const connectors = allConnectors().filter((c) => c.enabled());
  const settled = await Promise.allSettled(connectors.map((c) => c.fetchMentions(ctx)));

  const mentions: Mention[] = [];
  settled.forEach((r, i) => {
    const c = connectors[i];
    if (r.status === "rejected") {
      logger.warn("[reputation] connector rejected", { id: c.id, monitorId });
    } else {
      mentions.push(...r.value);
    }
  });

  if (mentions.length === 0) return { stored: 0, alerts: 0 };

  applySentiment(mentions);
  for (const m of mentions) m.influence = computeInfluence(m.estimatedReach, m.authorFollowers);

  const existingIds = new Set(
    (
      await ReputationMentionModel.find({ monitorId }, { sourceId: 1, _id: 0 }).lean()
    ).map((d) => d.sourceId),
  );

  const toInsert = mentions.filter((m) => !existingIds.has(m.id));
  if (toInsert.length === 0) return { stored: 0, alerts: 0 };

  const docs = toInsert.map((m) => ({
    creatorId,
    monitorId,
    sourceId: m.id,
    source: m.source,
    sourceLabel: m.sourceLabel ?? m.source,
    url: m.url,
    author: m.author ?? "",
    authorFollowers: m.authorFollowers ?? 0,
    title: m.title ?? "",
    body: m.text?.slice(0, 1000) ?? "",
    publishedAt: new Date(m.publishedAt),
    sentimentLabel: m.sentimentLabel ?? "neutral",
    sentimentScore: m.sentimentScore ?? 0,
    estimatedReach: m.estimatedReach,
    influence: m.influence ?? 0,
    hashtags: m.hashtags ?? [],
  }));

  await ReputationMentionModel.insertMany(docs, { ordered: false }).catch(() => {
    // ignore duplicate key errors from race conditions
  });

  let alertsCreated = 0;

  const negCount = docs.filter((d) => d.sentimentLabel === "negative").length;
  const negPct = (negCount / docs.length) * 100;
  if (negPct >= 40 && negCount >= 2) {
    await ReputationAlertModel.create({
      creatorId,
      monitorId,
      rule: "negative_threshold",
      severity: negPct >= 65 ? "critical" : "high",
      message: `${Math.round(negPct)}% of new mentions for "${keyword}" are negative (${negCount} of ${docs.length}).`,
      meta: { negPct: Math.round(negPct), total: docs.length, negCount },
    });
    alertsCreated++;
  }

  if (docs.length >= 10) {
    await ReputationAlertModel.create({
      creatorId,
      monitorId,
      rule: "mention_spike",
      severity: docs.length >= 20 ? "high" : "medium",
      message: `Mention spike detected: ${docs.length} new mentions for "${keyword}" in one scan.`,
      meta: { count: docs.length },
    });
    alertsCreated++;
  }

  const newsItems = docs.filter((d) => d.source === "news");
  for (const n of newsItems.slice(0, 3)) {
    await ReputationAlertModel.create({
      creatorId,
      monitorId,
      rule: "news_mention",
      severity: "medium",
      message: `News publication mentioned "${keyword}": "${(n.title || "").slice(0, 100)}"`,
      meta: { url: n.url, author: n.author },
    });
    alertsCreated++;
  }

  const highInfluence = docs.filter((d) => (d.influence ?? 0) >= 7);
  for (const h of highInfluence.slice(0, 2)) {
    await ReputationAlertModel.create({
      creatorId,
      monitorId,
      rule: "high_influence",
      severity: "low",
      message: `High-influence mention of "${keyword}" by ${h.author || "unknown"} on ${h.sourceLabel} (influence ${h.influence?.toFixed(1)}).`,
      meta: { url: h.url, influence: h.influence },
    });
    alertsCreated++;
  }

  return { stored: toInsert.length, alerts: alertsCreated };
}
