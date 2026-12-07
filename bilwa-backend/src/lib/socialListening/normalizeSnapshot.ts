import type { SocialListeningSnapshot } from "../models/social-listening-snapshot.model.js";
import { CATEGORY_ORDER } from "./util.js";

function emptyHotHours(): SocialListeningSnapshot["hotHours"] {
  const row = () => Array.from({ length: 24 }, () => 0);
  const matrix = () => Array.from({ length: 7 }, row);
  return {
    mentions: matrix(),
    reach: matrix(),
    interactions: matrix(),
    best: undefined,
  } as unknown as SocialListeningSnapshot["hotHours"];
}

/** Backfill extended metrics on snapshots saved before the Brand24-style fields existed. */
export function normalizeStoredSnapshot(doc: SocialListeningSnapshot | null): SocialListeningSnapshot | null {
  if (!doc) return null;
  if (doc.overview) return doc;

  const totals = doc.totals ?? { mentions: 0, reach: 0, authors: 0, positivePct: 0 };
  const mentions = totals.mentions ?? 0;
  const reach = totals.reach ?? 0;
  const breakdown = doc.sentimentBreakdown ?? { positive: 0, neutral: 0, negative: 0 };

  const overview = (doc.overview ?? {
    totalMentions: mentions,
    totalReach: reach,
    positiveMentions: breakdown.positive ?? 0,
    negativeMentions: breakdown.negative ?? 0,
    neutralMentions: breakdown.neutral ?? 0,
    averagePresenceScore: 0,
    ave: Math.round((reach / 1000) * 25),
    socialReach: 0,
    nonSocialReach: reach,
    ugc: 0,
    socialMentions: 0,
    nonSocialMentions: mentions,
    reactions: 0,
    comments: 0,
    shares: 0,
    totalInteractions: 0,
  }) as SocialListeningSnapshot["overview"];

  return {
    ...doc,
    overview,
    deltas: doc.deltas ?? { mentions: 0, reach: 0, ave: 0, interactions: 0 },
    mentionsByCategory:
      doc.mentionsByCategory ??
      CATEGORY_ORDER.map((category) => ({ category, count: 0, reach: 0, pct: 0 })),
    sentimentByCategory: doc.sentimentByCategory ?? [],
    activeSites: doc.activeSites ?? [],
    hotHours: doc.hotHours ?? emptyHotHours(),
    emotionsShare: doc.emotionsShare ?? [],
    mentions: doc.mentions ?? [],
  } as SocialListeningSnapshot;
}
