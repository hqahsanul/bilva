/**
 * Dummy “3rd party” social analytics — replace with a real HTTP client later.
 * Deterministic from (platform, handle) so refreshes are stable per account.
 */

export type DummySocialSnapshot = {
  followers: number;
  avgViews: number;
  avgLikes: number;
  /** Headline engagement % (same semantics as stored `engagementRate` on the account). */
  engagementRate: number;
  growth: number;
  verified: boolean;
  /** CV of per-post engagement ratios from synthetic recent posts. */
  postEngagementCv: number;
  syntheticPostSampleSize: number;
};

/** Deterministic 0–1 from string + salt (FNV-ish). */
function hash01(input: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  }
  return ((h >>> 0) % 10_000) / 10_000;
}

export function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean < 1e-9) return 0;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

/** Synthetic “recent post” engagement ratios (likes+comments proxy / views), 0–1 scale. */
function syntheticPostEngagementSeries(handle: string, platform: string, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const base = 0.018 + hash01(`${handle}|${platform}|post|${i}`, i) * 0.055;
    const viralSpike = i === 6 && hash01(`${handle}#viral`, 0) > 0.82 ? 0.12 + hash01(handle, 7) * 0.1 : 0;
    out.push(Math.min(0.42, base + viralSpike));
  }
  return out;
}

/** Static baseline followers per platform (dummy catalog). Tweaked by handle hash ±8%. */
const PLATFORM_BASE_FOLLOWERS: Record<string, number> = {
  instagram: 48_200,
  tiktok: 182_000,
  youtube: 612_000,
  x: 24_000,
  twitch: 9_400,
  facebook: 31_000,
  linkedin: 8_200,
  website: 0,
};

/**
 * Simulates GET profile + recent posts from an external vendor, then derives CV.
 * Swap this function body for `fetch(realUrl)` when credentials are available.
 */
export async function fetchDummySocialSnapshot(params: {
  platform: string;
  handle: string;
}): Promise<DummySocialSnapshot> {
  const { platform, handle } = params;
  const key = `${handle.trim().toLowerCase()}@${platform}`;

  // Tiny delay so clients can show loading / feel like a round-trip.
  await new Promise((r) => setTimeout(r, 60 + Math.floor(hash01(key, 42) * 120)));

  if (platform === "website" || platform === "linkedin") {
    const posts = [0.04, 0.055, 0.048];
    const cv = coefficientOfVariation(posts);
    return {
      followers: platform === "linkedin" ? 8200 : 0,
      avgViews: platform === "linkedin" ? 2100 : 1200,
      avgLikes: platform === "linkedin" ? 110 : 0,
      engagementRate: 3.2,
      growth: 1.1,
      verified: hash01(key, 3) > 0.55,
      postEngagementCv: cv,
      syntheticPostSampleSize: posts.length,
    };
  }

  const baseF = PLATFORM_BASE_FOLLOWERS[platform] ?? 22_000;
  const followers = Math.max(500, Math.round(baseF * (0.92 + hash01(key, 1) * 0.16)));

  const syntheticPostSampleSize = 12;
  const series = syntheticPostEngagementSeries(handle, platform, syntheticPostSampleSize);
  const postEngagementCv = +coefficientOfVariation(series).toFixed(3);

  const vf = 0.035 + hash01(key, 2) * 0.14;
  const avgViews = Math.round(followers * vf);
  const likeRate = 0.028 + hash01(key, 4) * 0.06;
  const avgLikes = Math.round(avgViews * likeRate);
  const engagementRate = +Math.min(18, Math.max(0.35, (series.reduce((a, b) => a + b, 0) / series.length) * 130)).toFixed(
    2,
  );
  const growth = +(-4 + hash01(key, 5) * 22).toFixed(1);
  const verified = hash01(key, 6) > 0.62;

  return {
    followers,
    avgViews,
    avgLikes,
    engagementRate,
    growth,
    verified,
    postEngagementCv,
    syntheticPostSampleSize,
  };
}
