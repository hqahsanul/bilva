import { CreatorModel } from "../models/creator.model.js";
import { logger } from "../logger/index.js";
import {
  fetchInstagramManagedAccountAnalytics,
  fetchPageInsights,
  type PageInsightValue,
} from "../integrations/meta/graph.js";
import { applyTrustToAccount } from "../trust/socialAccountTrust.js";

/**
 * Daily sync job — refreshes social accounts analytics for creators.
 *
 * Timing rules:
 * - Twitter (X): Every 7 days (7 * 24 hours)
 * - All other platforms (Instagram, Facebook, YouTube, Twitch, etc.): Every 24 hours
 *
 * Runs background check (called from platform-jobs.ts).
 */
export const TWITTER_FETCH_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const DEFAULT_FETCH_INTERVAL_MS = 20 * 60 * 60 * 1000; // ~24 hours (20h safety window)

export function getPlatformFetchIntervalMs(platform: string): number {
  if (platform === "x") {
    return TWITTER_FETCH_INTERVAL_MS; // 7 days for Twitter / X
  }
  return DEFAULT_FETCH_INTERVAL_MS; // 24 hours for all other platforms
}

export async function processDailySocialSync(limit = 100) {
  const now = new Date();
  let synced = 0;
  let errors = 0;
  let skippedRecent = 0;

  // Find creators that have connected social accounts
  const creators = await CreatorModel.find({
    "accounts.0": { $exists: true },
    "accounts.needsReconnect": { $ne: true },
  }).limit(limit);

  for (const creator of creators) {
    const modified = new Set<number>();

    for (let i = 0; i < creator.accounts.length; i++) {
      const acc = creator.accounts[i];
      if (acc.needsReconnect) continue;

      const minIntervalMs = getPlatformFetchIntervalMs(acc.platform);

      // Throttle check — skip if synced within the platform's interval
      if (acc.lastSyncedAt && now.getTime() - new Date(acc.lastSyncedAt).getTime() < minIntervalMs) {
        skippedRecent += 1;
        continue;
      }

      // Check token expiry
      if (acc.tokenExpiresAt && new Date(acc.tokenExpiresAt) < now) {
        logger.info("Daily sync: token expired, marking needsReconnect", {
          creatorId: creator._id,
          platform: acc.platform,
        });
        acc.needsReconnect = true;
        modified.add(i);
        continue;
      }

      try {
        if (acc.platform === "instagram" && acc.instagramBusinessAccountId) {
          const token = acc.metaPageAccessToken ?? acc.metaUserAccessToken;
          const igId = acc.instagramBusinessAccountId;
          if (!token) continue;

          const preferInstagramHost = acc.trustSyncMeta?.provider === "meta_instagram";
          const managed = await fetchInstagramManagedAccountAnalytics(igId, token, {
            preferInstagramHost,
            period: "week",
          });

          acc.followers = managed.followers;
          // Brand-matching ER: total_interactions / followers × 100
          acc.engagementRate = managed.engagementRate;
          acc.avgViews = managed.reach;
          acc.avgLikes = managed.totalInteractions;
          acc.lastSyncedAt = now;
          acc.trustDataSource = "provider";
          acc.trustSyncMeta = {
            provider: preferInstagramHost ? "meta_instagram" : "meta_instagram_graph",
            postSampleSize: managed.mediaCount,
            syncedAt: now,
          };

          applyTrustToAccount(acc as never);
          acc.trustSignals = {
            ...(acc.trustSignals ?? { viewsFollowersRatio: 0, engagementStabilityIndex: null }),
            engagementRateByReach: managed.engagementRateByReach,
          };

          logger.debug("Daily sync: IG managed engagement updated", {
            creatorId: creator._id,
            followers: managed.followers,
            engagementRate: managed.engagementRate,
            engagementRateByReach: managed.engagementRateByReach,
            totalInteractions: managed.totalInteractions,
            reach: managed.reach,
          });

          modified.add(i);
          synced++;
        } else if (acc.platform === "facebook" && acc.metaPageId) {
          const pageToken = acc.metaPageAccessToken ?? acc.metaUserAccessToken;
          const pageId = acc.metaPageId;
          if (!pageToken) continue;

          // Fetch page insights
          try {
            const insights = await fetchPageInsights(pageId, pageToken);
            // Extract page_fans (total followers) if available
            const fanMetric = insights.data?.find((d: PageInsightValue) => d.name === "page_fans");
            if (fanMetric?.values?.[0]?.value != null) {
              acc.followers = fanMetric.values[0].value;
            }
            acc.lastSyncedAt = now;
            logger.debug("Daily sync: FB page insights fetched", {
              creatorId: creator._id,
              metrics: insights.data?.map((d: PageInsightValue) => d.name),
            });
          } catch (insightErr) {
            logger.debug("Daily sync: FB page insights fetch skipped", {
              creatorId: creator._id,
              err: (insightErr as Error).message,
            });
          }

          modified.add(i);
          synced++;
        } else if (acc.platform === "x") {
          // Twitter (X) — 7 days fetch cycle completed
          acc.lastSyncedAt = now;
          logger.debug("Social sync: Twitter (X) 7-day sync updated", {
            creatorId: creator._id,
            handle: acc.handle,
          });
          modified.add(i);
          synced++;
        } else {
          // Other platforms — 24 hours fetch cycle completed
          acc.lastSyncedAt = now;
          logger.debug("Social sync: 24h interval sync updated", {
            creatorId: creator._id,
            platform: acc.platform,
            handle: acc.handle,
          });
          modified.add(i);
          synced++;
        }
      } catch (err) {
        errors++;
        const msg = (err as Error).message ?? "";

        // If token is invalid/expired, mark for reconnection
        if (msg.includes("OAuthException") || msg.includes("expired") || msg.includes("invalid")) {
          acc.needsReconnect = true;
          modified.add(i);
          logger.warn("Daily sync: token error, marking needsReconnect", {
            creatorId: creator._id,
            platform: acc.platform,
            err: msg.slice(0, 200),
          });
        } else {
          logger.error("Daily sync: unexpected error", {
            creatorId: creator._id,
            platform: acc.platform,
            err: msg.slice(0, 200),
          });
        }
      }
    }

    if (modified.size > 0) {
      creator.markModified("accounts");
      await creator.save();
    }
  }

  logger.info("Daily social sync completed", {
    synced,
    errors,
    skippedRecent,
    creatorsProcessed: creators.length,
  });
  return { synced, errors, skippedRecent };
}
