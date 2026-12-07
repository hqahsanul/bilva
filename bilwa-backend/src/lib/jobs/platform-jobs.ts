import { addMonths } from "../partnership/terms.js";
import { BrandPartnershipModel } from "../models/brand-partnership.model.js";
import { OrganizerReportScheduleModel } from "../models/organizer-report-schedule.model.js";
import { notifyUser } from "../email/notifyUser.js";
import { processInstagramFollowUps } from "../integrations/meta/automation.js";
import { processDailySocialSync } from "./daily-sync.js";
import { logger } from "../logger/index.js";
import { ContentCommentModel } from "../models/content-comment.model.js";
import { runAnalysisForCreator } from "../../routes/comment-intelligence.routes.js";
import type { Types } from "mongoose";

/** Marks due report schedules as run; export delivery is logged until email worker exists. */
export async function processDueReportSchedules() {
  const now = new Date();
  const due = await OrganizerReportScheduleModel.find({ active: true, nextRunAt: { $lte: now } }).limit(50);
  for (const row of due) {
    row.lastRunAt = now;
    row.nextRunAt =
      row.frequency === "weekly"
        ? new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
        : addMonths(now, 1);
    await row.save();
    const link =
      row.scope === "event" && row.eventId ? `/events/${row.eventId}` : "/analytics";
    await notifyUser({
      userId: row.userId,
      type: "organizer_report_ready",
      title: "Your report is ready",
      body: `Your scheduled ${row.frequency} ${row.scope === "event" ? "event" : "organizer"} report (${row.format}) is ready to download.`,
      link,
      meta: { scheduleId: row._id, scope: row.scope, eventId: row.eventId },
    });
    logger.info("organizer report schedule processed", {
      scheduleId: row._id,
      userId: row.userId,
      scope: row.scope,
      eventId: row.eventId,
    });
  }
  return due.length;
}

/** Extends active partnerships with `autoRenew` when `renewalAt` has passed. */
export async function processPartnershipRenewals() {
  const now = new Date();
  const due = await BrandPartnershipModel.find({
    status: "active",
    autoRenew: true,
    renewalAt: { $lte: now },
  }).limit(50);

  for (const p of due) {
    const months = p.termMonths ?? 12;
    const base = p.endsAt && p.endsAt > now ? p.endsAt : now;
    p.endsAt = addMonths(base, months);
    p.renewalAt = addMonths(p.endsAt, -1);
    await p.save();
    logger.info("partnership auto-renewed", { partnershipId: p._id, endsAt: p.endsAt });
  }
  return due.length;
}

export async function runPlatformJobsTick() {
  const [reports, renewals, igFollowUps, socialSync] = await Promise.all([
    processDueReportSchedules(),
    processPartnershipRenewals(),
    processInstagramFollowUps(),
    processDailySocialSync(),
  ]);
  return { reports, renewals, igFollowUps, socialSync };
}

/** Analyze every creator with persisted comments. The pipeline is local and idempotent. */
export async function processCommentIntelligenceAnalysis() {
  const creatorIds = (await ContentCommentModel.distinct("creatorId")) as Types.ObjectId[];
  let analyzed = 0;
  let skipped = 0;

  for (const creatorId of creatorIds) {
    try {
      await runAnalysisForCreator(creatorId);
      analyzed += 1;
    } catch (err) {
      skipped += 1;
      logger.warn("comment intelligence scheduled analysis skipped", {
        creatorId,
        err: err instanceof Error ? err.message : String(err),
      });
    }
  }

  logger.info("comment intelligence scheduled analysis completed", {
    creators: creatorIds.length,
    analyzed,
    skipped,
  });
  return { creators: creatorIds.length, analyzed, skipped };
}

export function startCommentIntelligenceScheduler(
  intervalMs = 30 * 60 * 1000,
) {
  const tick = () => {
    processCommentIntelligenceAnalysis().catch((err) =>
      logger.error("comment intelligence scheduler tick failed", {
        err: err instanceof Error ? err.message : String(err),
      }),
    );
  };
  tick();
  return setInterval(tick, intervalMs);
}

export function startPlatformJobScheduler(intervalMs = 60 * 60 * 1000) {
  const tick = () => {
    runPlatformJobsTick().catch((err) =>
      logger.error("platform jobs tick failed", { err: (err as Error).message }),
    );
  };
  tick();
  return setInterval(tick, intervalMs);
}
