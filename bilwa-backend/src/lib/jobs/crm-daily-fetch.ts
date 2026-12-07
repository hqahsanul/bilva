import cron from "node-cron";
import { ReputationMonitorModel } from "../models/index.js";
import type { MonitorFrequency } from "../models/reputation-monitor.model.js";
import { scanAndStoreReputation } from "../reputation/scan.js";
import { processDailySocialSync } from "./daily-sync.js";
import { logger } from "../logger/index.js";

const FREQUENCY_MS: Record<MonitorFrequency, number> = {
  realtime: 15 * 60 * 1000,
  hourly: 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
};

function isDue(frequency: MonitorFrequency, lastScannedAt: Date | null | undefined, now: Date) {
  if (!lastScannedAt) return true;
  const interval = FREQUENCY_MS[frequency] ?? FREQUENCY_MS.daily;
  return now.getTime() - new Date(lastScannedAt).getTime() >= interval;
}

/**
 * Creator CRM internet fetch:
 * - Scans due reputation monitors (Reddit / News / Wikipedia / YouTube, etc.)
 * - Default monitor frequency is daily → once per day from the internet
 * - Optionally refreshes connected Meta social stats once per day
 */
export async function processCreatorCrmInternetFetch(
  limit = 50,
  opts: { includeSocialSync?: boolean } = {},
) {
  const now = new Date();
  const monitors = await ReputationMonitorModel.find({ paused: { $ne: true } })
    .sort({ lastScannedAt: 1 })
    .limit(limit * 3)
    .lean();

  const due = monitors
    .filter((m) => isDue((m.frequency as MonitorFrequency) || "daily", m.lastScannedAt, now))
    .slice(0, limit);

  let scanned = 0;
  let stored = 0;
  let alerts = 0;
  let errors = 0;

  for (const monitor of due) {
    try {
      const result = await scanAndStoreReputation(
        monitor.creatorId,
        String(monitor._id),
        monitor.keyword,
        monitor.extraKeywords || "",
      );
      await ReputationMonitorModel.updateOne(
        { _id: monitor._id },
        { $set: { lastScannedAt: now } },
      );
      scanned += 1;
      stored += result.stored;
      alerts += result.alerts;
    } catch (err) {
      errors += 1;
      logger.warn("CRM daily reputation scan failed", {
        monitorId: String(monitor._id),
        creatorId: String(monitor.creatorId),
        err: (err as Error).message,
      });
    }
  }

  let socialSync: { synced: number; errors: number } | null = null;
  if (opts.includeSocialSync) {
    try {
      socialSync = await processDailySocialSync();
    } catch (err) {
      logger.warn("CRM daily social sync failed", { err: (err as Error).message });
      socialSync = { synced: 0, errors: 1 };
    }
  }

  logger.info("Creator CRM internet fetch completed", {
    monitorsDue: due.length,
    scanned,
    stored,
    alerts,
    errors,
    socialSync,
  });

  return { scanned, stored, alerts, errors, socialSync };
}

/** Once a day at 06:15 UTC — primary CRM internet pull for creators. */
export function startCreatorCrmDailyFetchJobs() {
  cron.schedule("15 6 * * *", () => {
    processCreatorCrmInternetFetch(50, { includeSocialSync: true }).catch((err) =>
      logger.error("creator CRM daily fetch failed", { err: (err as Error).message }),
    );
  });

  // Hourly tick only processes monitors that are actually due (daily still once/day).
  cron.schedule("20 * * * *", () => {
    processCreatorCrmInternetFetch(25, { includeSocialSync: false }).catch((err) =>
      logger.error("creator CRM due-monitor fetch failed", { err: (err as Error).message }),
    );
  });

  logger.info("creator CRM internet fetch jobs scheduled (daily 06:15 UTC + hourly due check)");
}
