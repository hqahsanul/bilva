/**
 * Transparent heuristic trust scoring for connected social accounts.
 * Replace / extend with provider-driven signals when a 3rd-party API is wired:
 * pass `postEngagementCv` and any raw post metrics into the input type.
 *
 * Methodology (plain language, surfaced to brands in the API/UI):
 * - Views vs followers: unusually high views relative to audience size can indicate
 *   inflated view counts; very low views vs large followings can indicate inactive/bought audiences.
 * - Engagement depth: headline engagement rate compared to rough platform norms.
 * - Consistency: when `postEngagementCv` is provided (coefficient of variation of per-post
 *   engagement), reward stable patterns and flag spiky / bot-like swings.
 * - Growth velocity: very fast follower growth on already-large accounts is flagged for review
 *   (not proof of fraud — context matters).
 * - Platform verified badge: small positive signal only.
 */

export type TrustFactorId =
  | "views_followers_balance"
  | "engagement_depth"
  | "engagement_consistency"
  | "audience_growth_pattern"
  | "platform_verified"
  | "portfolio_link";

export type TrustFactor = {
  id: TrustFactorId;
  label: string;
  /** Points added to the baseline (can be negative). */
  contribution: number;
  summary: string;
  explanation: string;
};

export type SocialAccountTrustInput = {
  platform: string;
  followers: number;
  avgViews: number;
  avgLikes: number;
  engagementRate: number;
  growth: number;
  verified: boolean;
  /** Optional: CV of engagement across recent posts (lower = steadier). From analytics API. */
  postEngagementCv?: number;
};

export type SocialAccountTrustResult = {
  score: number;
  factors: TrustFactor[];
  signals: {
    viewsFollowersRatio: number;
    /** 0–1, higher = steadier; null when only heuristics without post-level API. */
    engagementStabilityIndex: number | null;
    dataSource: "heuristic" | "provider";
  };
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const VIDEO_PLATFORMS = new Set(["instagram", "tiktok", "youtube", "facebook", "twitch"]);

export function computeSocialAccountTrust(input: SocialAccountTrustInput): SocialAccountTrustResult {
  const factors: TrustFactor[] = [];
  const followers = Math.max(0, Math.floor(input.followers));
  const avgViews = Math.max(0, input.avgViews);
  const ratio = avgViews / Math.max(followers, 1);
  const hasProviderCv = input.postEngagementCv !== undefined && Number.isFinite(input.postEngagementCv);
  const dataSource: "heuristic" | "provider" = hasProviderCv ? "provider" : "heuristic";

  if (input.platform === "website" || input.platform === "linkedin") {
    factors.push({
      id: "portfolio_link",
      label: "Link-based channel",
      contribution: 0,
      summary: "Neutral baseline",
      explanation:
        input.platform === "website"
          ? "We do not infer audience authenticity from a website URL alone. Trust for this row is informational only until measurable social stats are linked."
          : "Professional networks behave differently from content feeds. Authenticity signals here are limited without cross-linked content analytics.",
    });
    const score = input.platform === "linkedin" ? 62 : 58;
    const stability =
      hasProviderCv && input.postEngagementCv !== undefined
        ? clamp(1 - clamp(input.postEngagementCv, 0, 3) / 1.25, 0, 1)
        : null;
    return {
      score,
      factors,
      signals: { viewsFollowersRatio: ratio, engagementStabilityIndex: stability, dataSource },
    };
  }

  // --- Views / followers balance ---
  let vfContribution = 0;
  let vfSummary = "Typical reach depth";
  let vfExplanation =
    `Avg views per post (${avgViews.toLocaleString()}) vs followers (${followers.toLocaleString()}) gives a ratio of ${ratio.toFixed(4)}. `;
  if (!VIDEO_PLATFORMS.has(input.platform)) {
    vfContribution = 0;
    vfSummary = "Not scored for this platform type";
    vfExplanation += "This platform type is not scored with video-style view ratios.";
  } else if (followers < 500) {
    vfContribution = 2;
    vfSummary = "Small audience — limited signal";
    vfExplanation += "Audiences under ~500 followers produce noisy ratios; we apply a light bonus only.";
  } else if (ratio > 0.85) {
    vfContribution = -18;
    vfSummary = "Views high vs audience size";
    vfExplanation +=
      "Views are very high relative to follower count. That can happen with viral outliers, but it is also a pattern seen with inflated metrics. We surface this for transparency — not as a verdict.";
  } else if (ratio > 0.45 && followers >= 50_000) {
    vfContribution = -10;
    vfSummary = "Elevated views vs followers";
    vfExplanation +=
      "For larger accounts, sustained views this high vs follower size deserve a second look alongside content quality and niche.";
  } else if (ratio < 0.002 && followers >= 25_000) {
    vfContribution = -8;
    vfSummary = "Low view depth vs followers";
    vfExplanation +=
      "Very low average views compared to follower size can indicate an inactive audience or purchased followers. Many legitimate accounts recover with better distribution — we flag for review.";
  } else if (ratio >= 0.02 && ratio <= 0.35) {
    vfContribution = 10;
    vfSummary = "Healthy reach depth";
    vfExplanation +=
      "This band is commonly seen with authentic creators where views scale sensibly with audience size.";
  } else {
    vfContribution = 4;
    vfSummary = "Within a common range";
    vfExplanation += "The ratio sits in a broad acceptable band given headline numbers only.";
  }
  factors.push({
    id: "views_followers_balance",
    label: "Views ÷ followers balance",
    contribution: vfContribution,
    summary: vfSummary,
    explanation: vfExplanation,
  });

  // --- Engagement depth (headline rate only) ---
  const er = clamp(input.engagementRate, 0, 100);
  let erContribution = 0;
  let erSummary = "Engagement in range";
  let erExplanation = `Reported engagement rate is ${er.toFixed(2)}%. `;
  if (input.platform === "tiktok" && er < 0.4) {
    erContribution = -12;
    erSummary = "Low engagement for short-form";
    erExplanation +=
      "TikTok feeds often show higher interaction when audiences are real and content resonates. Very low headline rates warrant a closer look.";
  } else if ((input.platform === "instagram" || input.platform === "facebook") && er < 0.35 && followers >= 10_000) {
    erContribution = -10;
    erSummary = "Thin engagement vs audience";
    erExplanation +=
      "For mid-size+ audiences on feed platforms, sub‑0.35% sustained engagement can correlate with disengaged or inflated audiences.";
  } else if (er >= 1.2 && er <= 8) {
    erContribution = 12;
    erSummary = "Strong interaction depth";
    erExplanation += "Engagement sits in a band that usually reflects healthy audience participation for many niches.";
  } else if (er > 8 && followers < 200_000) {
    erContribution = 4;
    erSummary = "High engagement";
    erExplanation +=
      "High engagement can be excellent (niche communities) or can accompany small samples — we add a modest bonus, not a blanket endorsement.";
  } else {
    erContribution = 3;
    erSummary = "Acceptable headline engagement";
    erExplanation += "Based on headline rate alone; post-level consistency improves confidence when available.";
  }
  factors.push({
    id: "engagement_depth",
    label: "Engagement depth (headline)",
    contribution: erContribution,
    summary: erSummary,
    explanation: erExplanation,
  });

  // --- Consistency ---
  let stability: number | null = null;
  let consContribution = 0;
  let consSummary = "Consistency unknown (no post-level API yet)";
  let consExplanation =
    "We have not received per-post engagement spread from your analytics provider yet. When connected, we score spikes vs steady performance and explain the math here.";
  if (hasProviderCv) {
    const cv = clamp(input.postEngagementCv!, 0, 3);
    stability = clamp(1 - cv / 1.25, 0, 1);
    if (cv <= 0.38) {
      consContribution = 14;
      consSummary = "Steady engagement across posts";
      consExplanation = `Coefficient of variation ≈ ${cv.toFixed(2)} across recent posts — low variance suggests consistent audience behavior rather than one-off spikes.`;
    } else if (cv <= 0.65) {
      consContribution = 6;
      consSummary = "Moderate variance";
      consExplanation = `CV ≈ ${cv.toFixed(2)} — some swing is normal; overall still within a reasonable band.`;
    } else {
      consContribution = -12;
      consSummary = "Erratic post-to-post engagement";
      consExplanation = `CV ≈ ${cv.toFixed(2)} — large swings can be organic (viral hits) but are also common when engagement is purchased in bursts. Shown for transparency.`;
    }
  }
  factors.push({
    id: "engagement_consistency",
    label: "Engagement consistency",
    contribution: consContribution,
    summary: consSummary,
    explanation: consExplanation,
  });

  // --- Growth pattern ---
  const g = input.growth;
  let grContribution = 0;
  let grSummary = "Growth velocity typical";
  let grExplanation = `Trailing growth signal: ${g >= 0 ? "+" : ""}${g.toFixed(1)}% (30d-style field). `;
  if (followers >= 150_000 && g > 22) {
    grContribution = -10;
    grSummary = "Very fast growth on a large base";
    grExplanation +=
      "Large accounts rarely sustain >~22% monthly follower growth organically. This is flagged for review, not penalized outright.";
  } else if (followers >= 30_000 && g > 35) {
    grContribution = -8;
    grSummary = "Aggressive audience growth";
    grExplanation +=
      "Rapid growth can be paid acquisition or viral moments — we surface velocity so brands can ask the right questions.";
  } else if (g >= -5 && g <= 18) {
    grContribution = 6;
    grSummary = "Stable trajectory";
    grExplanation += "Growth sits in a band that looks sustainable for many creators.";
  } else {
    grContribution = 2;
    grSummary = "Mixed growth signal",
    grExplanation += "Growth alone is not proof of quality or fraud — combined with other factors it adds context.";
  }
  factors.push({
    id: "audience_growth_pattern",
    label: "Audience growth pattern",
    contribution: grContribution,
    summary: grSummary,
    explanation: grExplanation,
  });

  // --- Verified ---
  const verContribution = input.verified ? 5 : 0;
  factors.push({
    id: "platform_verified",
    label: "Platform verified badge",
    contribution: verContribution,
    summary: input.verified ? "Verified on platform" : "Not platform-verified",
    explanation: input.verified
      ? "The channel shows a platform verification badge — a modest positive signal (badges can be gamed, but they still matter to buyers)."
      : "No platform verification detected on the handle we stored. This does not mean the account is inauthentic.",
  });

  const baseline = 54;
  const raw = baseline + factors.reduce((s, f) => s + f.contribution, 0);
  const score = Math.round(clamp(raw, 12, 97));

  return {
    score,
    factors,
    signals: {
      viewsFollowersRatio: ratio,
      engagementStabilityIndex: stability,
      dataSource,
    },
  };
}

export function applyTrustToAccount(
  acc: {
    followers?: number;
    avgViews?: number;
    avgLikes?: number;
    engagementRate?: number;
    growth?: number;
    verified?: boolean;
    platform: string;
    trustScore?: number;
    trustFactors?: TrustFactor[];
    trustSignals?: {
      viewsFollowersRatio?: number;
      engagementStabilityIndex?: number | null;
      engagementRateByReach?: number | null;
    };
    trustComputedAt?: Date;
    trustDataSource?: "heuristic" | "provider";
  },
  api?: { postEngagementCv?: number },
): void {
  const { score, factors, signals } = computeSocialAccountTrust({
    platform: acc.platform,
    followers: acc.followers ?? 0,
    avgViews: acc.avgViews ?? 0,
    avgLikes: acc.avgLikes ?? 0,
    engagementRate: acc.engagementRate ?? 0,
    growth: acc.growth ?? 0,
    verified: !!acc.verified,
    postEngagementCv: api?.postEngagementCv,
  });
  acc.trustScore = score;
  acc.trustFactors = factors;
  const prevReachEr =
    acc.trustSignals && "engagementRateByReach" in acc.trustSignals
      ? (acc.trustSignals as { engagementRateByReach?: number | null }).engagementRateByReach
      : null;
  acc.trustSignals = {
    viewsFollowersRatio: signals.viewsFollowersRatio,
    engagementStabilityIndex: signals.engagementStabilityIndex,
    engagementRateByReach: prevReachEr ?? null,
  };
  acc.trustComputedAt = new Date();
  acc.trustDataSource = signals.dataSource;
}
