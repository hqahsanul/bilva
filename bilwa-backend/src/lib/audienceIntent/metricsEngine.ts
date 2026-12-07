import type { Types } from "mongoose";
import { AudienceIntentMetricsModel } from "../models/audience-intent-metrics.model.js";
import type { IntentLifecycle } from "./engine.js";

const ARCHIVE_INACTIVE_DAYS = 30;
const METRICS_PERIOD_DAYS = 7;

export type PeriodGrowth = {
  growthRate: number;
  previousSignalCount: number;
  currentSignalCount: number;
};

export async function recordIntentMetrics(
  creatorId: Types.ObjectId | string,
  intentId: Types.ObjectId | string,
  slug: string,
  snapshot: {
    signalCount: number;
    uniquePlatformUserCount: number;
    demandScore: number;
    businessValueScore: number;
    priorityScore: number;
  },
): Promise<PeriodGrowth> {
  const periodEnd = new Date();
  const periodStart = new Date(Date.now() - METRICS_PERIOD_DAYS * 86400000);

  const previous = await AudienceIntentMetricsModel.findOne({ creatorId, slug })
    .sort({ periodEnd: -1 })
    .lean();

  const previousSignalCount = previous?.signalCount ?? 0;
  let growthRate = 0;
  if (previousSignalCount >= 3) {
    growthRate = Math.round(
      ((snapshot.signalCount - previousSignalCount) / previousSignalCount) * 100,
    );
  } else if (previousSignalCount > 0 && snapshot.signalCount > previousSignalCount) {
    growthRate = Math.min(100, (snapshot.signalCount - previousSignalCount) * 25);
  }

  await AudienceIntentMetricsModel.create({
    creatorId,
    intentId,
    slug,
    periodStart,
    periodEnd,
    signalCount: snapshot.signalCount,
    previousSignalCount,
    uniquePlatformUserCount: snapshot.uniquePlatformUserCount,
    growthRate,
    demandScore: snapshot.demandScore,
    businessValueScore: snapshot.businessValueScore,
    priorityScore: snapshot.priorityScore,
  });

  return { growthRate, previousSignalCount, currentSignalCount: snapshot.signalCount };
}

export function applyPeriodGrowthToLifecycle(
  signalCount: number,
  growthRate: number,
  growthStatus: string,
  lastDetectedAt: Date,
): IntentLifecycle {
  const daysSinceActive = (Date.now() - lastDetectedAt.getTime()) / 86400000;
  if (daysSinceActive > ARCHIVE_INACTIVE_DAYS && signalCount < 3) return "ARCHIVED";

  if (signalCount < 3) return "NEW";
  if (growthStatus === "RISING" || growthRate >= 50) return "RISING";
  if (growthStatus === "DECLINING" || growthRate <= -25) return "DECLINING";
  if (signalCount >= 15 && Math.abs(growthRate) < 20) return "MATURE";
  return "EMERGING";
}

export type ResolutionSnapshot = {
  baselineSignalCount: number;
  measuredAt: Date;
  currentSignalCount: number;
  requestReductionPct: number;
};

export function computeResolutionSnapshot(
  baselineSignalCount: number,
  measuredAt: Date,
  currentSignalCount: number,
): ResolutionSnapshot | null {
  if (!baselineSignalCount || baselineSignalCount <= 0) return null;
  const reduction = Math.max(
    0,
    Math.round(((baselineSignalCount - currentSignalCount) / baselineSignalCount) * 1000) / 10,
  );
  return {
    baselineSignalCount,
    measuredAt,
    currentSignalCount,
    requestReductionPct: reduction,
  };
}
