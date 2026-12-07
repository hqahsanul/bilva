import { createHash } from "node:crypto";
import { getRedis } from "../cache/redis.js";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

export type StorePostMetrics = {
  id?: string;
  type?: string;
  shortCode?: string;
  url?: string;
  likesCount: number;
  commentsCount: number;
  videoViewCount?: number;
  timestamp?: string;
};

export type StoreSocialPlatformStat = {
  platform: string;
  handle: string;
  followers: number;
  source: string;
  latestPosts?: StorePostMetrics[];
};

export type StoreSocialFollowerStats = {
  total: number;
  platforms: StoreSocialPlatformStat[];
  fetchedAt: string;
};

import { twitchProvider } from "../integrations/twitch/twitchProvider.js";

const CACHE_TTL_SEC = 6 * 60 * 60;
const STORE_SOCIAL_KEYS = ["instagram", "tiktok", "youtube", "x", "twitch"] as const;
function cacheKey(social: Record<string, string | undefined>): string {
  const payload = STORE_SOCIAL_KEYS.map((k) => `${k}:${(social[k] ?? "").trim().toLowerCase()}`).join("|");
  const hash = createHash("sha256").update(payload).digest("hex").slice(0, 24);
  return `store:social-stats:v2:${hash}`;
}

const stripAt = (s: string) => s.trim().replace(/^@+/, "");

/** Extract a platform handle/username from a store social field value. */
export function extractSocialHandle(platform: string, raw: string): string | null {
  const val = raw.trim();
  if (!val || platform === "website") return null;

  if (!/^https?:\/\//i.test(val)) {
    return stripAt(val) || null;
  }

  try {
    const url = new URL(val.startsWith("http") ? val : `https://${val}`);
    const parts = url.pathname.split("/").filter(Boolean);

    switch (platform) {
      case "instagram":
        return stripAt(parts[0] ?? "") || null;
      case "tiktok":
        return stripAt(parts.find((p) => p.startsWith("@")) ?? parts[0] ?? "") || null;
      case "youtube": {
        const atHandle = parts.find((p) => p.startsWith("@"));
        if (atHandle) return stripAt(atHandle);
        if (parts[0] === "channel" && parts[1]) return parts[1];
        if (parts[0] === "c" && parts[1]) return parts[1];
        return stripAt(parts[0] ?? "") || null;
      }
      case "x": {
        const blocked = new Set(["home", "i", "intent", "share"]);
        const handle = parts.find((p) => !blocked.has(p.toLowerCase()));
        return stripAt(handle ?? "") || null;
      }
      case "facebook":
        return stripAt(parts[0] ?? "") || null;
      case "threads":
        return stripAt(parts.find((p) => p.startsWith("@")) ?? parts[0] ?? "") || null;
      case "snapchat":
        return stripAt((parts[0] === "add" ? parts[1] : parts[0]) ?? "") || null;
      case "linkedin":
        if ((parts[0] === "in" || parts[0] === "company") && parts[1]) return parts[1];
        return stripAt(parts[0] ?? "") || null;
      case "pinterest":
        return stripAt(parts[0] ?? "") || null;
      case "discord":
        if (parts[0] === "invite" && parts[1]) return parts[1];
        return stripAt(parts[0] ?? "") || null;
      case "telegram":
        return stripAt(parts[0] ?? "") || null;
      case "whatsapp":
        return stripAt(parts[0] ?? "") || null;
      case "spotify":
        if (parts[0] === "artist" && parts[1]) return parts[1];
        if (parts[0] === "user" && parts[1]) return parts[1];
        return stripAt(parts[0] ?? "") || null;
      case "twitch":
        return stripAt(parts[0] ?? "") || null;
      case "onlyfans":
        return stripAt(parts[0] ?? "") || null;
      default:
        return stripAt(parts[parts.length - 1] ?? val) || null;
    }
  } catch {
    return stripAt(val) || null;
  }
}

function pickFollowers(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  const candidates = [
    o.followersCount,
    o.followers,
    o.follower_count,
    o.followerCount,
    o.subscriberCount,
    o.subscribers,
    (o.profile as Record<string, unknown> | undefined)?.followersCount,
    (o.data as Record<string, unknown> | undefined)?.followersCount,
    (o.data as Record<string, unknown> | undefined)?.followers,
    (o.data as Record<string, unknown> | undefined)?.followerCount,
    (o.data as Record<string, unknown> | undefined)?.follower_count,
    (o.profile as Record<string, unknown> | undefined)?.followers,
    (o.profile as Record<string, unknown> | undefined)?.followerCount,
    (o.statistics as Record<string, unknown> | undefined)?.subscriberCount,
  ];
  for (const c of candidates) {
    const n = typeof c === "string" ? Number(c.replace(/,/g, "")) : Number(c);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return null;
}

/**
 * Third-party profile-stats provider for Linkme store follower counts.
 * Configure LINKME_SOCIAL_FOLLOWERS_API_BASE + LINKME_SOCIAL_FOLLOWERS_API_KEY.
 *
 * Expected contract:
 *   POST {base}/profile
 *   Authorization: Bearer {key}
 *   Body: { platform, handle }
 *   Response: { followers: number } (or nested equivalents)
 */
async function fetchPlatformFollowers(
  platform: string,
  handle: string,
): Promise<{ followers: number; source: string; latestPosts?: StorePostMetrics[] } | null> {
  if (platform === "twitch" && env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET) {
    try {
      const profile = await twitchProvider.getProfile(handle);
      if (profile && typeof profile.followers === "number") {
        return {
          followers: profile.followers,
          source: "twitch_helix_provider",
        };
      }
    } catch (err) {
      logger.warn("[store social followers] twitchProvider failed, falling back to intelligence provider", { handle, err });
    }
  }

  const apiKey =
    env.LINKME_SOCIAL_FOLLOWERS_API_KEY?.trim() ||
    env.SOCIAL_PROVIDER_API_KEY?.trim() ||
    "dev_intelligence_secret";
  const apiBase =
    env.LINKME_SOCIAL_FOLLOWERS_API_BASE?.trim().replace(/\/$/, "") ||
    "http://localhost:4003/v1";

  try {
    console.log(`[MAIN SERVICE] Fetching social followers for platform=${platform}, handle=${handle} from ${apiBase}/profile`);
    const res = await fetch(`${apiBase}/profile`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ platform, handle, username: handle }),
      signal: AbortSignal.timeout(130_000),
    });
    if (!res.ok) {
      console.warn(`[MAIN SERVICE] Provider HTTP error ${res.status} for platform=${platform}, handle=${handle}`);
      logger.warn("[store social followers] provider HTTP error", { platform, handle, status: res.status });
      return null;
    }
    const json = (await res.json()) as any;
    console.log(`[MAIN SERVICE] Provider raw JSON response for platform=${platform}, handle=${handle}:`, JSON.stringify(json));
    const followers = pickFollowers(json);
    if (followers == null) {
      console.warn(`[MAIN SERVICE] Provider response missing followers for platform=${platform}, handle=${handle}`);
      logger.warn("[store social followers] provider response missing followers", { platform, handle });
      return null;
    }
    console.log(`[MAIN SERVICE] Picked followers count: ${followers} for platform=${platform}, handle=${handle}`);
    const latestPosts = Array.isArray(json?.latestPosts)
      ? (json.latestPosts as StorePostMetrics[]).slice(0, 5)
      : Array.isArray(json?.latestPostsMetrics)
      ? (json.latestPostsMetrics as StorePostMetrics[]).slice(0, 5)
      : undefined;

    return { followers, source: "linkme_social_followers_api", latestPosts };
  } catch (err) {
    logger.warn("[store social followers] provider request failed", {
      platform,
      handle,
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function fetchFollowerStats(
  social: Record<string, string | undefined>,
): Promise<StoreSocialFollowerStats> {
  const platforms: StoreSocialPlatformStat[] = [];
  const entries = Object.entries(social) as [string, string | undefined][];

  await Promise.all(
    entries.map(async ([platform, raw]) => {
      if (!raw?.trim() || platform === "website") return;
      if (!STORE_SOCIAL_KEYS.includes(platform as (typeof STORE_SOCIAL_KEYS)[number])) return;
      const handle = extractSocialHandle(platform, raw);
      if (!handle) return;
      const result = await fetchPlatformFollowers(platform, handle);
      if (!result) return;
      platforms.push({
        platform,
        handle,
        followers: result.followers,
        source: result.source,
        latestPosts: result.latestPosts,
      });
    }),
  );

  platforms.sort((a, b) => a.platform.localeCompare(b.platform));

  return {
    total: platforms.reduce((sum, p) => sum + p.followers, 0),
    platforms,
    fetchedAt: new Date().toISOString(),
  };
}

/** Empty / whitespace values remove a platform; omitted keys are left unchanged. */
export function applySocialPatch(
  existing: Record<string, string | undefined> | null | undefined,
  patch: Record<string, string | undefined>,
): Record<string, string | undefined> {
  const next: Record<string, string | undefined> = { ...(existing ?? {}) };
  for (const [key, value] of Object.entries(patch)) {
    if (value == null || String(value).trim() === "") {
      delete next[key];
    } else {
      next[key] = String(value).trim();
    }
  }
  return next;
}

export async function resolveStoreSocialFollowerStats(
  social: Record<string, string | undefined> | null | undefined,
): Promise<StoreSocialFollowerStats> {
  const normalized = social ?? {};
  const key = cacheKey(normalized);

  try {
    const redis = getRedis();
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached) as StoreSocialFollowerStats;
  } catch {
    // Redis optional — continue without cache.
  }

  const stats = await fetchFollowerStats(normalized);

  try {
    const redis = getRedis();
    await redis.set(key, JSON.stringify(stats), "EX", CACHE_TTL_SEC);
  } catch {
    // ignore cache write failures
  }

  return stats;
}

export async function invalidateStoreSocialFollowerStatsCache(
  social: Record<string, string | undefined> | null | undefined,
): Promise<void> {
  if (!social) return;
  const key = cacheKey(social);
  try {
    const redis = getRedis();
    await redis.del(key);
  } catch {
    // ignore
  }
}
