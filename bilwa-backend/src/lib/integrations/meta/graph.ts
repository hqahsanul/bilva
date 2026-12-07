import { createHmac, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { logger } from "../../logger/index.js";
import { coefficientOfVariation } from "../dummySocialAnalytics.js";

const INSTAGRAM_STORE_OAUTH_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_messages",
  "instagram_business_manage_comments"
].join(",");



/** Instagram Login auth (sign-in only). Profile, no stored analytics/comment tokens. */
const INSTAGRAM_OAUTH_SCOPES = "instagram_business_basic";

/** Creator account connection — profile, insights, and comments for CRM sync. */
const CREATOR_INSTAGRAM_OAUTH_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_insights",
  "instagram_business_manage_comments",
].join(",");

/**
 * Creator Account Connection (Facebook Page).
 * Uses Facebook Login for Business (graph.facebook.com).
 * Includes analytics permissions for page insights + daily sync.
 */
const CREATOR_FACEBOOK_SOCIAL_OAUTH_SCOPES = [
  "public_profile",
  "pages_show_list",
  "pages_read_engagement"
].join(",");

/**
 * Auto DM — messaging & comment automation.
 * Uses Facebook Login for Business (graph.facebook.com).
 * Separate from creator connection scopes.
 */
const AUTO_DM_OAUTH_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_messages",
  "instagram_business_manage_comments"
].join(",");

export function isMetaAppConfigured() {
  return Boolean(env.META_APP_ID && env.META_APP_SECRET);
}

export function isInstagramStoreConfigured() {
  return Boolean(env.META_INSTAGRAM_APP_ID && env.META_INSTAGRAM_APP_SECRET);
}

export function instagramAppId() {
  const id = env.META_INSTAGRAM_APP_ID;
  if (!id) throw new Error("META_INSTAGRAM_APP_ID is not configured");
  return id;
}

export function instagramAppSecret() {
  const secret = env.META_INSTAGRAM_APP_SECRET;
  if (!secret) throw new Error("META_INSTAGRAM_APP_SECRET is not configured");
  return secret;
}

export function isMetaEnvConnectionConfigured() {
  return Boolean(env.META_PAGE_ACCESS_TOKEN && env.META_PAGE_ID && env.META_INSTAGRAM_ACCOUNT_ID);
}

export function isMetaLive() {
  return isMetaAppConfigured() || isInstagramStoreConfigured() || isMetaEnvConnectionConfigured();
}

export function metaGraphBase() {
  return `https://graph.facebook.com/${env.META_GRAPH_API_VERSION}`;
}

export function instagramGraphBase() {
  return `https://graph.instagram.com/${env.META_GRAPH_API_VERSION}`;
}

export function instagramApiBase() {
  return "https://api.instagram.com";
}

export function metaApiPublicUrl() {
  return (env.META_API_PUBLIC_URL ?? `http://localhost:${env.PORT}`).replace(/\/$/, "");
}

export function metaOAuthRedirectUri() {
  return env.META_OAUTH_REDIRECT_URI ?? `${metaApiPublicUrl()}/v1/store/me/instagram/oauth/callback`;
}

export function metaCreatorSocialOAuthRedirectUri() {
  return `${metaApiPublicUrl()}/v1/me/social-accounts/instagram/oauth/callback`;
}

export function metaCreatorFacebookSocialOAuthRedirectUri() {
  return `${metaApiPublicUrl()}/v1/me/social-accounts/facebook/oauth/callback`;
}

export function metaAutoDmOAuthRedirectUri() {
  return env.META_OAUTH_REDIRECT_URI ?? `${metaApiPublicUrl()}/v1/store/me/instagram/oauth/callback`;
}

export function metaWebhookCallbackUrl() {
  return `${metaApiPublicUrl()}/v1/webhooks/meta`;
}

export function metaAppAccessToken() {
  return `${env.META_APP_ID}|${env.META_APP_SECRET}`;
}

export function signInstagramOAuthState(userId: string) {
  return jwt.sign({ sub: userId, purpose: "ig_connect" }, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
}

export function signCreatorInstagramOAuthState(userPubId: string) {
  return jwt.sign({ sub: userPubId, purpose: "creator_ig_social" }, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
}

export function signCreatorFacebookOAuthState(userPubId: string) {
  return jwt.sign({ sub: userPubId, purpose: "creator_fb_social" }, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
}

export function signAutoDmOAuthState(userPubId: string) {
  return jwt.sign({ sub: userPubId, purpose: "auto_dm_connect" }, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
}

export function verifyInstagramOAuthState(state: string): string {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
  if (payload.purpose !== "ig_connect" || !payload.sub) throw new Error("Invalid OAuth state");
  return payload.sub;
}

export function verifyCreatorInstagramOAuthState(state: string): string {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
  if (payload.purpose !== "creator_ig_social" || !payload.sub) throw new Error("Invalid OAuth state");
  return payload.sub;
}

export function verifyCreatorFacebookOAuthState(state: string): string {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
  if (payload.purpose !== "creator_fb_social" || !payload.sub) throw new Error("Invalid OAuth state");
  return payload.sub;
}

export function verifyAutoDmOAuthState(state: string): string {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
  if (payload.purpose !== "auto_dm_connect" || !payload.sub) throw new Error("Invalid OAuth state");
  return payload.sub;
}

export function buildInstagramOAuthUrl(state: string) {
  console.log("buildInstagramOAuthUrl====>", metaCreatorSocialOAuthRedirectUri());
  const params = new URLSearchParams({
    client_id: instagramAppId(),
    redirect_uri: metaOAuthRedirectUri(),
    state,
    scope: INSTAGRAM_STORE_OAUTH_SCOPES,
    response_type: "code",
  });
  return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
}

export function buildCreatorInstagramOAuthUrl(state: string) {
  const params = new URLSearchParams({
    client_id: instagramAppId(),
    redirect_uri: metaCreatorSocialOAuthRedirectUri(),
    state,
    scope: CREATOR_INSTAGRAM_OAUTH_SCOPES,
    response_type: "code",
  });
  return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
}

export function buildCreatorFacebookOAuthUrl(state: string) {
  const params = new URLSearchParams({
    client_id: env.META_APP_ID!,
    redirect_uri: metaCreatorFacebookSocialOAuthRedirectUri(),
    state,
    scope: CREATOR_FACEBOOK_SOCIAL_OAUTH_SCOPES,
    response_type: "code",
  });
  if (env.META_FACEBOOK_LOGIN_CONFIG_ID) {
    params.set("config_id", env.META_FACEBOOK_LOGIN_CONFIG_ID);
    params.delete("scope"); // Rely on Meta Dashboard configuration instead of inline scopes
  }
  return `https://www.facebook.com/${env.META_GRAPH_API_VERSION}/dialog/oauth?${params.toString()}`;
}

/** Build OAuth URL for Auto DM — uses Facebook Login for Business with messaging scopes. */
export function buildAutoDmOAuthUrl(state: string) {
  const params = new URLSearchParams({
    client_id: env.META_APP_ID!,
    redirect_uri: metaAutoDmOAuthRedirectUri(),
    state,
    scope: AUTO_DM_OAUTH_SCOPES,
    response_type: "code",
  });
  if (env.META_FACEBOOK_LOGIN_CONFIG_ID) {
    params.set("config_id", env.META_FACEBOOK_LOGIN_CONFIG_ID);
    params.delete("scope"); // Rely on Meta Dashboard configuration instead of inline scopes
  }
  return `https://www.facebook.com/${env.META_GRAPH_API_VERSION}/dialog/oauth?${params.toString()}`;
}

async function graphFetch<T>(
  path: string,
  opts: { method?: string; token: string; body?: Record<string, unknown>; host?: string },
): Promise<T> {
  const base = opts.host ?? metaGraphBase();
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (opts.token) url.searchParams.set("access_token", opts.token);
  const res = await fetch(url, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = (await res.json()) as T & { error?: { message?: string; code?: number } };
  if (!res.ok || data.error) {
    throw new Error(data.error?.message ?? `Meta Graph API error (${res.status})`);
  }
  return data;
}

export async function exchangeOAuthCode(code: string, redirectUri?: string) {
  const redirect_uri = redirectUri ?? metaOAuthRedirectUri();
  const params = new URLSearchParams({
    client_id: env.META_APP_ID!,
    client_secret: env.META_APP_SECRET!,
    redirect_uri,
    code,
  });
  const url = `${metaGraphBase()}/oauth/access_token?${params.toString()}`;
  const res = await fetch(url);
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: { message?: string } };
  if (!res.ok || !data.access_token) throw new Error(data.error?.message ?? "OAuth token exchange failed");
  return { access_token: data.access_token, expires_in: data.expires_in };
}

/** Instagram Business Login — store marketing / auto-DM connect */
export async function exchangeInstagramOAuthCode(code: string, redirectUri?: string) {
  const redirect_uri = redirectUri ?? metaOAuthRedirectUri();
  const body = new URLSearchParams({
    client_id: instagramAppId(),
    client_secret: instagramAppSecret(),
    grant_type: "authorization_code",
    redirect_uri,
    code,
  });
  const res = await fetch(`${instagramApiBase()}/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await res.json()) as {
    access_token?: string;
    user_id?: string | number;
    data?: Array<{ access_token?: string; user_id?: string | number }>;
    error_message?: string;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error_message ?? data.error?.message ?? "Instagram OAuth token exchange failed");
  }
  const access_token = data.access_token ?? data.data?.[0]?.access_token;
  const user_id = data.user_id ?? data.data?.[0]?.user_id;
  if (!access_token || user_id == null) {
    throw new Error("Instagram OAuth token exchange returned incomplete data");
  }
  return { access_token, user_id: String(user_id) };
}



export async function getLongLivedInstagramToken(shortLivedToken: string) {
  const params = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: instagramAppSecret(),
    access_token: shortLivedToken,
  });
  const url = `${instagramGraphBase()}/access_token?${params.toString()}`;
  console.log("Instagram long-lived token exchange url====>", url);
  const res = await fetch(url);
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: { message?: string } };
  if (!res.ok || !data.access_token) {
    console.log("Instagram long-lived token exchange failed====>", data.error?.message);
    throw new Error(data.error?.message ?? "Instagram long-lived token exchange failed");
  }
  return { access_token: data.access_token, expires_in: data.expires_in };
}






export async function fetchInstagramLoginProfile(accessToken: string) {
  const params = new URLSearchParams({
    fields: "user_id,username,id,followers_count,media_count",
    access_token: accessToken,
  });
  const res = await fetch(`${instagramGraphBase()}/me?${params.toString()}`);
  const data = (await res.json()) as {
    user_id?: string;
    id?: string;
    username?: string;
    followers_count?: number;
    media_count?: number;
    error?: { message?: string };
  };
  if (!res.ok || data.error) throw new Error(data.error?.message ?? "Failed to fetch Instagram profile");
  return {
    instagramAccountId: String(data.user_id ?? data.id ?? ""),
    username: data.username,
    followers_count: data.followers_count,
    media_count: data.media_count,
  };
}

export async function getLongLivedUserToken(shortLivedToken: string) {
  const params = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: env.META_APP_ID!,
    client_secret: env.META_APP_SECRET!,
    fb_exchange_token: shortLivedToken,
  });
  const url = `${metaGraphBase()}/oauth/access_token?${params.toString()}`;
  const res = await fetch(url);
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: { message?: string } };
  if (!res.ok || !data.access_token) throw new Error(data.error?.message ?? "Long-lived token exchange failed");
  return { access_token: data.access_token, expires_in: data.expires_in };
}

export type MetaPageWithInstagram = {
  id: string;
  name: string;
  access_token: string;
  instagram_business_account?: { id: string; username?: string };
};

export async function listPagesWithInstagram(userAccessToken: string) {
  const data = await graphFetch<{ data: MetaPageWithInstagram[] }>(
    "/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}",
    { token: userAccessToken },
  );
  return (data.data ?? []).filter((p) => p.instagram_business_account?.id);
}

export type MetaFacebookPage = {
  id: string;
  name: string;
  username?: string;
  fan_count?: number;
  followers_count?: number;
  link?: string;
  access_token?: string;
  picture?: { data?: { url?: string } };
};

async function graphFetchAbsolute<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const data = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok || data.error) {
    throw new Error(data.error?.message ?? `Meta Graph API error (${res.status})`);
  }
  return data;
}

export async function listFacebookPages(userAccessToken: string) {
  const fields = "id,name,username,followers_count,fan_count,link,access_token,picture{url}";
  const pages: MetaFacebookPage[] = [];
  let url: string | null =
    `${metaGraphBase()}/me/accounts?fields=${encodeURIComponent(fields)}&limit=100&access_token=${encodeURIComponent(userAccessToken)}`;

  while (url) {
    const data: { data?: MetaFacebookPage[]; paging?: { next?: string } } = await graphFetchAbsolute(url);
    pages.push(...(data.data ?? []));
    url = data.paging?.next ?? null;
  }

  console.log("Pages found, returning", pages);
  return pages ?? [];
}

export type MetaFacebookPost = {
  id: string;
  message?: string;
  created_time: string;
  likes?: {
    summary?: {
      total_count: number;
    };
  };
  comments?: {
    summary?: {
      total_count: number;
    };
  };
  shares?: {
    count: number;
  };
};

export async function fetchFacebookPagePosts(
  pageId: string,
  pageAccessToken: string,
  limit = 25,
) {
  const fields = "id,message,created_time,likes.limit(0).summary(true),comments.limit(0).summary(true),shares";
  return graphFetch<{ data: MetaFacebookPost[] }>(
    `/${pageId}/posts?fields=${encodeURIComponent(fields)}&limit=${limit}`,
    { token: pageAccessToken },
  );
}

export async function fetchFacebookPageAnalytics(
  pageId: string,
  pageAccessToken: string,
  followers: number,
) {
  try {
    const postsData = await fetchFacebookPagePosts(pageId, pageAccessToken);
    const posts = postsData.data ?? [];
    const postSampleSize = posts.length;

    if (postSampleSize === 0) {
      return {
        avgLikes: 0,
        engagementRate: 0,
        postEngagementCv: 0,
        postSampleSize: 0,
      };
    }

    let totalLikes = 0;
    let totalComments = 0;
    let totalShares = 0;
    const postEngagements: number[] = [];

    for (const post of posts) {
      const l = post.likes?.summary?.total_count ?? 0;
      const c = post.comments?.summary?.total_count ?? 0;
      const s = post.shares?.count ?? 0;
      totalLikes += l;
      totalComments += c;
      totalShares += s;
      postEngagements.push(l + c + s);
    }

    const avgLikes = Math.round(totalLikes / postSampleSize);

    let engagementRate = 0;
    if (followers > 0) {
      const totalEngagement = totalLikes + totalComments + totalShares;
      const avgEngagementPerPost = totalEngagement / postSampleSize;
      engagementRate = +((avgEngagementPerPost / followers) * 100).toFixed(2);
    }

    const postEngagementCv = +coefficientOfVariation(postEngagements).toFixed(3);

    return {
      avgLikes,
      engagementRate,
      postEngagementCv,
      postSampleSize,
    };
  } catch (err) {
    logger.warn("Failed to fetch Facebook page analytics, using defaults", {
      pageId,
      err: err instanceof Error ? err.message : String(err),
    });
    return {
      avgLikes: 0,
      engagementRate: 0,
      postEngagementCv: 0,
      postSampleSize: 0,
    };
  }
}


export async function fetchFacebookUserProfile(userAccessToken: string) {
  return graphFetch<{ id: string; name: string; link?: string }>("/me?fields=id,name,link", {
    token: userAccessToken,
  });
}

export async function debugMetaUserToken(userAccessToken: string) {
  const params = new URLSearchParams({
    input_token: userAccessToken,
    access_token: metaAppAccessToken(),
  });
  const res = await fetch(`${metaGraphBase()}/debug_token?${params.toString()}`);
  return (await res.json()) as {
    data?: { scopes?: string[]; user_id?: string; is_valid?: boolean };
  };
}

export type InstagramBusinessProfile = {
  id: string;
  username?: string;
  followers_count?: number;
  media_count?: number;
};

export async function fetchInstagramBusinessProfile(
  instagramAccountId: string,
  pageAccessToken: string,
  options?: { useInstagramHost?: boolean },
) {
  const host = options?.useInstagramHost ? instagramGraphBase() : metaGraphBase();
  return graphFetch<InstagramBusinessProfile>(
    `/${instagramAccountId}?fields=username,followers_count,media_count`,
    { token: pageAccessToken, host },
  );
}

export async function ensureInstagramWebhookSubscription() {
  if (!isMetaAppConfigured() || !env.META_WEBHOOK_VERIFY_TOKEN) return false;
  const callbackUrl = metaWebhookCallbackUrl();
  try {
    await graphFetch(`/${env.META_APP_ID}/subscriptions`, {
      method: "POST",
      token: metaAppAccessToken(),
      body: {
        object: "instagram",
        callback_url: callbackUrl,
        verify_token: env.META_WEBHOOK_VERIFY_TOKEN,
        fields: "comments,messages,message_reactions,mentions",
      },
    });
    logger.info("Meta Instagram webhook subscription ensured", { callbackUrl });
    return true;
  } catch (err) {
    logger.warn("Meta Instagram webhook subscription failed (may already exist)", {
      err: (err as Error).message,
    });
    return false;
  }
}

// ── Analytics / Insights API ──────────────────────────────────────────────

export type PageInsightValue = {
  name: string;
  period: string;
  values: Array<{ value: number; end_time: string }>;
  title: string;
  description: string;
  id: string;
};

/**
 * Fetch Facebook Page insights.
 * @see https://developers.facebook.com/docs/graph-api/reference/page/insights/
 */
export async function fetchPageInsights(
  pageId: string,
  pageAccessToken: string,
  metrics = ["page_impressions", "page_engaged_users", "page_fans"],
  period = "day",
) {
  return graphFetch<{ data: PageInsightValue[] }>(
    `/${pageId}/insights?metric=${metrics.join(",")}&period=${period}`,
    { token: pageAccessToken },
  );
}

export type InstagramInsightValue = {
  name: string;
  period: string;
  values?: Array<{ value: number; end_time?: string }>;
  /** Present when requesting `metric_type=total_value`. */
  total_value?: { value: number };
  title?: string;
  description?: string;
  id: string;
};

export type InstagramAccountInsightsOptions = {
  metrics?: string[];
  period?: string;
  /** Prefer `total_value` aggregation (Meta managed-account engagement formula). */
  metricType?: "total_value" | "time_series";
  useInstagramHost?: boolean;
};

/**
 * Fetch Instagram Creator/Business account insights.
 * @see https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/insights
 */
export async function fetchInstagramAccountInsights(
  igAccountId: string,
  accessToken: string,
  metricsOrOptions:
    | string[]
    | InstagramAccountInsightsOptions = ["reach", "impressions", "accounts_engaged", "profile_views"],
  periodArg = "day",
) {
  const options: InstagramAccountInsightsOptions = Array.isArray(metricsOrOptions)
    ? { metrics: metricsOrOptions, period: periodArg }
    : metricsOrOptions;

  const metrics = options.metrics ?? ["reach", "impressions", "accounts_engaged", "profile_views"];
  const period = options.period ?? "day";
  const host = options.useInstagramHost ? instagramGraphBase() : metaGraphBase();

  const params = new URLSearchParams({
    metric: metrics.join(","),
    period,
  });
  if (options.metricType) params.set("metric_type", options.metricType);

  return graphFetch<{ data: InstagramInsightValue[] }>(
    `/${igAccountId}/insights?${params.toString()}`,
    { token: accessToken, host },
  );
}

/** Read a single numeric insight value from either `total_value` or time-series `values`. */
export function readInstagramInsightValue(metric: InstagramInsightValue | undefined): number {
  if (!metric) return 0;
  if (metric.total_value?.value != null && Number.isFinite(metric.total_value.value)) {
    return metric.total_value.value;
  }
  const series = metric.values ?? [];
  if (series.length === 0) return 0;
  const last = series[series.length - 1]?.value;
  return typeof last === "number" && Number.isFinite(last) ? last : 0;
}

export type InstagramManagedEngagement = {
  followers: number;
  totalInteractions: number;
  reach: number;
  accountsEngaged: number;
  /** Brand-matching ER: total_interactions / followers × 100 */
  engagementRate: number;
  /** Content-quality ER: accounts_engaged / reach × 100 */
  engagementRateByReach: number;
  mediaCount: number;
};

/**
 * Managed Instagram account engagement from Meta account insights + follower count.
 *
 * ER (followers) = total_interactions / followers_count × 100  ← stored as engagementRate
 * ER (reach)     = accounts_engaged / reach × 100
 */
export function computeInstagramManagedEngagement(input: {
  followers: number;
  totalInteractions: number;
  reach: number;
  accountsEngaged: number;
  mediaCount?: number;
}): InstagramManagedEngagement {
  const followers = Math.max(0, input.followers);
  const totalInteractions = Math.max(0, input.totalInteractions);
  const reach = Math.max(0, input.reach);
  const accountsEngaged = Math.max(0, input.accountsEngaged);

  const engagementRate =
    followers > 0 ? +((totalInteractions / followers) * 100).toFixed(2) : 0;
  const engagementRateByReach =
    reach > 0 ? +((accountsEngaged / reach) * 100).toFixed(2) : 0;

  return {
    followers,
    totalInteractions,
    reach,
    accountsEngaged,
    engagementRate,
    engagementRateByReach,
    mediaCount: input.mediaCount ?? 0,
  };
}

/**
 * Fetch followers + weekly total_value insights and compute both engagement rates.
 * Tries Instagram Graph host first (native Login), then Facebook Graph.
 */
export async function fetchInstagramManagedAccountAnalytics(
  igAccountId: string,
  accessToken: string,
  options?: { preferInstagramHost?: boolean; period?: string },
): Promise<InstagramManagedEngagement> {
  const preferIg = options?.preferInstagramHost ?? true;
  const period = options?.period ?? "week";
  const hosts: boolean[] = preferIg ? [true, false] : [false, true];

  let profile: InstagramCreatorProfile | null = null;
  let lastProfileErr: unknown;
  for (const useInstagramHost of hosts) {
    try {
      profile = await fetchInstagramCreatorProfile(igAccountId, accessToken, { useInstagramHost });
      break;
    } catch (err) {
      lastProfileErr = err;
    }
  }
  if (!profile) {
    throw lastProfileErr instanceof Error
      ? lastProfileErr
      : new Error("Failed to fetch Instagram profile for engagement");
  }

  const followers = profile.followers_count ?? 0;
  let insights: { data: InstagramInsightValue[] } | null = null;
  let lastInsightErr: unknown;

  for (const useInstagramHost of hosts) {
    try {
      insights = await fetchInstagramAccountInsights(igAccountId, accessToken, {
        metrics: ["total_interactions", "reach", "accounts_engaged"],
        period,
        metricType: "total_value",
        useInstagramHost,
      });
      break;
    } catch (err) {
      lastInsightErr = err;
    }
  }

  if (!insights) {
    logger.warn("Instagram managed insights unavailable; engagement defaults to 0", {
      igAccountId,
      err: lastInsightErr instanceof Error ? lastInsightErr.message : String(lastInsightErr),
    });
    return computeInstagramManagedEngagement({
      followers,
      totalInteractions: 0,
      reach: 0,
      accountsEngaged: 0,
      mediaCount: profile.media_count ?? 0,
    });
  }

  const data = insights.data ?? [];
  const totalInteractions = readInstagramInsightValue(data.find((d) => d.name === "total_interactions"));
  const reach = readInstagramInsightValue(data.find((d) => d.name === "reach"));
  const accountsEngaged = readInstagramInsightValue(data.find((d) => d.name === "accounts_engaged"));

  return computeInstagramManagedEngagement({
    followers,
    totalInteractions,
    reach,
    accountsEngaged,
    mediaCount: profile.media_count ?? 0,
  });
}

export type InstagramCreatorProfile = {
  id: string;
  username?: string;
  followers_count?: number;
  follows_count?: number;
  media_count?: number;
  profile_picture_url?: string;
};

/**
 * Fetch full Instagram Creator/Business profile via Graph API.
 * Uses graph.facebook.com (not graph.instagram.com).
 */
export async function fetchInstagramCreatorProfile(
  igAccountId: string,
  accessToken: string,
  options?: { useInstagramHost?: boolean },
) {
  const host = options?.useInstagramHost ? instagramGraphBase() : metaGraphBase();
  const fields = options?.useInstagramHost
    ? "username,followers_count,media_count,profile_picture_url"
    : "username,followers_count,follows_count,media_count,profile_picture_url";
  return graphFetch<InstagramCreatorProfile>(
    `/${igAccountId}?fields=${fields}`,
    { token: accessToken, host },
  );
}

export type InstagramMediaItem = {
  id: string;
  caption?: string;
  media_type?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
};

/** Fetch recent Instagram media for a creator/business account. */
export async function fetchInstagramMedia(igAccountId: string, accessToken: string, limit = 25) {
  return graphFetch<{ data: InstagramMediaItem[] }>(
    `/${igAccountId}/media?fields=id,caption,media_type,timestamp,like_count,comments_count&limit=${limit}`,
    { token: accessToken },
  );
}

export type InstagramLoginMediaItem = {
  id: string;
  caption?: string;
  media_type: string;
  timestamp: string;
  like_count?: number;
  comments_count?: number;
  insights?: {
    data?: Array<{
      name: string;
      values?: Array<{ value: number }>;
    }>;
  };
};

export async function fetchInstagramLoginMedia(accessToken: string, limit = 25) {
  const fields = "id,caption,media_type,timestamp,like_count,comments_count,insights.metric(reach,impressions,total_interactions)";
  return graphFetch<{ data: InstagramLoginMediaItem[] }>(
    `/me/media?fields=${encodeURIComponent(fields)}&limit=${limit}`,
    { token: accessToken, host: instagramGraphBase() },
  );
}

export async function fetchInstagramLoginAnalytics(
  accessToken: string,
  followers: number,
) {
  try {
    const mediaData = await fetchInstagramLoginMedia(accessToken);
    const media = mediaData.data ?? [];
    const postSampleSize = media.length;

    if (postSampleSize === 0) {
      return {
        avgLikes: 0,
        avgViews: 0,
        engagementRate: 0,
        postEngagementCv: 0,
        postSampleSize: 0,
      };
    }

    let totalLikes = 0;
    let totalReach = 0;
    let totalEngagement = 0;
    const postEngagements: number[] = [];

    for (const item of media) {
      const likes = item.like_count ?? 0;
      const comments = item.comments_count ?? 0;
      totalLikes += likes;

      // Extract reach and total_interactions from insights
      let reach = 0;
      let interactions = likes + comments; // fallback

      const insightsData = item.insights?.data ?? [];
      const reachMetric = insightsData.find((m) => m.name === "reach");
      if (reachMetric && reachMetric.values?.[0]?.value != null) {
        reach = reachMetric.values[0].value;
      }

      const interactionsMetric = insightsData.find((m) => m.name === "total_interactions");
      if (interactionsMetric && interactionsMetric.values?.[0]?.value != null) {
        interactions = interactionsMetric.values[0].value;
      }

      totalReach += reach;
      totalEngagement += interactions;
      postEngagements.push(interactions);
    }

    const avgLikes = Math.round(totalLikes / postSampleSize);
    const avgViews = Math.round(totalReach / postSampleSize);

    let engagementRate = 0;
    if (followers > 0) {
      const avgEngagementPerPost = totalEngagement / postSampleSize;
      engagementRate = +((avgEngagementPerPost / followers) * 100).toFixed(2);
    }

    const postEngagementCv = +coefficientOfVariation(postEngagements).toFixed(3);

    return {
      avgLikes,
      avgViews,
      engagementRate,
      postEngagementCv,
      postSampleSize,
    };
  } catch (err) {
    logger.warn("Failed to fetch Instagram login analytics, using defaults", {
      err: err instanceof Error ? err.message : String(err),
    });
    return {
      avgLikes: 0,
      avgViews: 0,
      engagementRate: 0,
      postEngagementCv: 0,
      postSampleSize: 0,
    };
  }
}


export type InstagramMediaInsightValue = {
  name: string;
  period: string;
  values: Array<{ value: number }>;
  title: string;
  id: string;
};

/** Fetch insights for a specific Instagram media post. */
export async function fetchInstagramMediaInsights(
  mediaId: string,
  accessToken: string,
  metrics = ["likes", "comments", "shares", "saved", "reach"],
) {
  return graphFetch<{ data: InstagramMediaInsightValue[] }>(
    `/${mediaId}/insights?metric=${metrics.join(",")}`,
    { token: accessToken },
  );
}

export async function sendPrivateReplyToComment(
  instagramAccountId: string,
  commentId: string,
  message: string,
  pageAccessToken: string,
  options?: { useInstagramHost?: boolean },
) {
  const host = options?.useInstagramHost ? instagramGraphBase() : metaGraphBase();
  return graphFetch<{ recipient_id?: string; message_id?: string }>(`/${instagramAccountId}/messages`, {
    method: "POST",
    token: pageAccessToken,
    body: {
      recipient: { comment_id: commentId },
      message: { text: message },
    },
    host,
  });
}

export async function sendPublicReplyToComment(
  commentId: string,
  message: string,
  pageAccessToken: string,
  options?: { useInstagramHost?: boolean },
) {
  const host = options?.useInstagramHost ? instagramGraphBase() : metaGraphBase();
  return graphFetch<{ id?: string }>(`/${commentId}/replies`, {
    method: "POST",
    token: pageAccessToken,
    body: {
      message,
    },
    host,
  });
}

export async function sendInstagramDirectMessage(
  instagramAccountId: string,
  recipientInstagramUserId: string,
  message: string,
  pageAccessToken: string,
  options?: { useInstagramHost?: boolean },
) {
  const host = options?.useInstagramHost ? instagramGraphBase() : metaGraphBase();
  return graphFetch<{ recipient_id?: string; message_id?: string }>(`/${instagramAccountId}/messages`, {
    method: "POST",
    token: pageAccessToken,
    body: {
      recipient: { id: recipientInstagramUserId },
      message: { text: message },
    },
    host,
  });
}

export function verifyMetaWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined) {
  const secret = env.META_INSTAGRAM_APP_SECRET;
  if (!secret || !signatureHeader?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const received = signatureHeader.slice("sha256=".length);
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  } catch {
    return false;
  }
}

export type InstagramCommentEvent = {
  instagramAccountId: string;
  commentId: string;
  text: string;
  fromId?: string;
  fromUsername?: string;
  mediaId?: string;
  publishedAt?: string;
};

export type InstagramMessageEvent = {
  instagramAccountId: string;
  senderId: string;
  text: string;
  timestamp: number;
};

export function parseInstagramWebhookPayload(payload: unknown): {
  comments: InstagramCommentEvent[];
  messages: InstagramMessageEvent[];
} {
  const comments: InstagramCommentEvent[] = [];
  const messages: InstagramMessageEvent[] = [];

  try {
    if (!payload || typeof payload !== "object") {
      console.warn("Instagram webhook: empty or non-object payload");
      return { comments, messages };
    }

    const root = payload as { object?: string; entry?: unknown[] };
    if (root.object !== "instagram" || !Array.isArray(root.entry)) {
      console.warn("Instagram webhook: unexpected payload shape", {
        object: root.object,
        hasEntry: Array.isArray(root.entry),
      });
      return { comments, messages };
    }

    for (const entry of root.entry) {
      try {
        if (!entry || typeof entry !== "object") continue;
        const igAccountId = String((entry as { id?: string }).id ?? "");
        const changes = (entry as { changes?: unknown[] }).changes;
        if (Array.isArray(changes)) {
          for (const change of changes) {
            try {
              if (!change || typeof change !== "object") continue;
              const c = change as { field?: string; value?: Record<string, unknown> };
              if (c.field !== "comments" || !c.value) continue;
              const val = c.value;
              const commentId = String(val.id ?? "");
              const text = String(val.text ?? "");
              if (!commentId || !text) continue;
              const from = val.from as { id?: string; username?: string } | undefined;
              const media = val.media as { id?: string } | undefined;
              const timestamp = val.timestamp;
              comments.push({
                instagramAccountId: igAccountId,
                commentId,
                text,
                fromId: from?.id,
                fromUsername: from?.username,
                mediaId: media?.id,
                publishedAt:
                  typeof timestamp === "string"
                    ? timestamp
                    : typeof timestamp === "number"
                      ? new Date(timestamp * 1000).toISOString()
                      : undefined,
              });
            } catch (err) {
              console.error("Instagram webhook: failed to parse comment change", err, change);
            }
          }
        }

        const messaging = (entry as { messaging?: unknown[] }).messaging;
        if (Array.isArray(messaging)) {
          for (const item of messaging) {
            try {
              if (!item || typeof item !== "object") continue;
              const m = item as {
                sender?: { id?: string };
                timestamp?: number;
                message?: { text?: string; is_echo?: boolean };
              };
              if (m.message?.is_echo) continue;
              const text = m.message?.text?.trim();
              const senderId = m.sender?.id;
              if (!senderId || !text) continue;
              messages.push({
                instagramAccountId: igAccountId,
                senderId,
                text,
                timestamp: m.timestamp ?? Date.now(),
              });
            } catch (err) {
              console.error("Instagram webhook: failed to parse message event", err, item);
            }
          }
        }
      } catch (err) {
        console.error("Instagram webhook: failed to parse entry", err, entry);
      }
    }
  } catch (err) {
    console.error("Instagram webhook: payload parse failed", err);
  }

  return { comments, messages };
}
