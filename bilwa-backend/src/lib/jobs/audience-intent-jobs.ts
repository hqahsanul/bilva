import cron from "node-cron";
import {
  AudienceIntentModel,
  ContentCommentModel,
} from "../models/index.js";
import { notifyUser } from "../email/notifyUser.js";
import { logger } from "../logger/index.js";
import { getWeeklyDigest, queueAudienceIntentAggregation } from "../audienceIntent/service.js";

export async function runHourlyIntentAggregation() {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const creatorIds = await ContentCommentModel.distinct("creatorId", {
    processedAt: { $gte: since },
  });

  for (const creatorId of creatorIds.slice(0, 200)) {
    await queueAudienceIntentAggregation(String(creatorId));
  }

  return creatorIds.length;
}

export async function runWeeklyIntentDigest() {
  const creatorIds = await AudienceIntentModel.distinct("creatorId", {
    lifecycleStatus: { $ne: "ARCHIVED" },
  });

  let sent = 0;
  for (const creatorId of creatorIds.slice(0, 200)) {
    try {
      const digest = await getWeeklyDigest(creatorId);
      if (!digest.topIntents.length) continue;

      await notifyUser({
        userId: creatorId as any,
        type: "audience_intent_weekly_digest",
        title: digest.title,
        body: digest.narrative.slice(0, 240),
        link: "/comment-intelligence",
        meta: { generatedAt: digest.generatedAt },
      });
      sent += 1;
    } catch (err) {
      logger.warn("weekly intent digest failed", {
        creatorId: String(creatorId),
        err: (err as Error).message,
      });
    }
  }

  return sent;
}

export function startAudienceIntentJobs() {
  cron.schedule("0 * * * *", () => {
    runHourlyIntentAggregation().catch((err) =>
      logger.error("hourly intent aggregation failed", { err: (err as Error).message }),
    );
  });

  cron.schedule("0 9 * * 1", () => {
    runWeeklyIntentDigest().catch((err) =>
      logger.error("weekly intent digest failed", { err: (err as Error).message }),
    );
  });

  logger.info("audience intent cron jobs scheduled");
}
