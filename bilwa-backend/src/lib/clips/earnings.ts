import type { ClipCampaign } from "../models/clip-campaign.model.js";
import type { ClipSubmission } from "../models/clip-submission.model.js";

export function calculateClipEarnings(
  campaign: Pick<ClipCampaign, "payModel" | "payRateUSD">,
  submission: Pick<ClipSubmission, "reportedViews" | "verifiedViews">,
  verifiedViewsOverride?: number,
): number {
  const rate = Math.max(0, campaign.payRateUSD ?? 0);
  if (campaign.payModel === "per_clip") {
    return Math.round(rate * 100) / 100;
  }
  const views = Math.max(
    0,
    verifiedViewsOverride ?? submission.verifiedViews ?? submission.reportedViews ?? 0,
  );
  const earned = (views / 1000) * rate;
  return Math.round(earned * 100) / 100;
}
