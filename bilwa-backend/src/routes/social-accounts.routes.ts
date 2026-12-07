import { Router } from "express";
import type { Types } from "mongoose";
import jwt from "jsonwebtoken";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  CreatorModel,
  env,
  newId,
  requireAuth,
  requireRole,
  SOCIAL_PLATFORMS,
  UserModel,
  validate,
  WalletModel,
} from "../lib/index.js";
import { fetchDummySocialSnapshot } from "../lib/integrations/dummySocialAnalytics.js";
import {
  buildCreatorFacebookOAuthUrl,
  buildCreatorInstagramOAuthUrl,
  debugMetaUserToken,
  exchangeOAuthCode,
  fetchFacebookPageAnalytics,
  fetchFacebookUserProfile,
  fetchInstagramCreatorProfile,
  fetchInstagramLoginAnalytics,
  fetchInstagramManagedAccountAnalytics,
  getLongLivedUserToken,
  isInstagramStoreConfigured,
  isMetaAppConfigured,
  listFacebookPages,
  listPagesWithInstagram,
  metaCreatorFacebookSocialOAuthRedirectUri,
  metaCreatorSocialOAuthRedirectUri,
  signCreatorFacebookOAuthState,
  signCreatorInstagramOAuthState,
  verifyCreatorFacebookOAuthState,
  verifyCreatorInstagramOAuthState,
} from "../lib/integrations/meta/graph.js";
import {
  exchangeInstagramLoginAuthCode,
  metaLoginCompleteUrl,
  metaLoginErrorUrl,
  signOAuthExchangeTicket,
} from "../lib/integrations/meta/login.js";
import type { AppRole } from "../lib/auth/jwt.js";
import { signAccess, signRefresh } from "../lib/auth/jwt.js";
import { toSessionUser } from "../lib/auth/sessionUser.js";
import {
  buildCreatorYoutubeOAuthUrl,
  exchangeGoogleCode,
  googleYoutubeRedirectUri,
  isGoogleConfigured,
  signCreatorYoutubeOAuthState,
  verifyCreatorYoutubeOAuthState,
} from "../lib/integrations/google/oauth.js";
import {
  fetchMyYoutubeChannel,
  youtubeChannelHandle,
  youtubeChannelUrl,
} from "../lib/integrations/google/youtube.js";
import {
  buildCreatorXOAuthUrl,
  exchangeXCode,
  fetchXUserProfile,
  generatePkcePair,
  isXConfigured,
  signCreatorXOAuthState,
  verifyCreatorXOAuthState,
  verifyXLoginState,
  xProfileUrl,
} from "../lib/integrations/x/oauth.js";
import {
  buildCreatorTwitchOAuthUrl,
  exchangeTwitchCode,
  fetchTwitchFollowerCount,
  fetchTwitchUser,
  isTwitchConfigured,
  signCreatorTwitchOAuthState,
  twitchProfileUrl,
  verifyCreatorTwitchOAuthState,
} from "../lib/integrations/twitch/oauth.js";
import { twitchProvider } from "../lib/integrations/twitch/twitchProvider.js";
import { applyTrustToAccount } from "../lib/trust/socialAccountTrust.js";

export const socialAccountsRouter = Router();

// ── Schemas ─────────────────────────────────────────────────────────────────
const platformEnum = z.enum(SOCIAL_PLATFORMS);

const createSchema = z.object({
  platform: platformEnum,
  handle: z.string().trim().min(1).max(120),
  url: z.string().url().optional().or(z.literal("")),
  profilePictureUrl: z.string().url().optional().or(z.literal("")),
  followers: z.number().int().nonnegative().optional(),
  engagementRate: z.number().min(0).max(100).optional(),
  avgViews: z.number().int().nonnegative().optional(),
  avgLikes: z.number().int().nonnegative().optional(),
  growth: z.number().optional(),
  verified: z.boolean().optional(),
  /** When a 3rd-party analytics API returns per-post engagement spread (CV), pass it here for consistency scoring. */
  postEngagementCv: z.number().min(0).max(3).optional(),
});

const updateSchema = createSchema.partial();

// ── Helpers ─────────────────────────────────────────────────────────────────
type TrustFactorPayload = {
  id: string;
  label: string;
  contribution: number;
  summary: string;
  explanation: string;
};

type AccountPayload = {
  id: string;
  platform: string;
  handle: string;
  url?: string;
  profilePictureUrl?: string;
  followers: number;
  engagementRate: number;
  avgViews: number;
  avgLikes: number;
  growth: number;
  verified: boolean;
  connectedAt: string;
  lastSyncedAt: string;
  /** True when the OAuth token expired or Meta revoked access — user must reconnect. */
  needsReconnect: boolean;
  tokenExpiresAt?: string;
  trustScore: number;
  trustComputedAt?: string;
  trustDataSource: "heuristic" | "provider";
  trustFactors: TrustFactorPayload[];
  trustSignals: {
    viewsFollowersRatio: number;
    engagementStabilityIndex: number | null;
    engagementRateByReach: number | null;
  };
  trustSyncMeta?: {
    provider: string;
    postSampleSize: number;
    syncedAt: string;
  };
};

type AccountDoc = {
  id: string;
  platform: string;
  handle: string;
  url?: string | null;
  profilePictureUrl?: string;
  followers?: number;
  engagementRate?: number;
  avgViews?: number;
  avgLikes?: number;
  growth?: number;
  verified?: boolean;
  connectedAt: Date | string;
  lastSyncedAt: Date | string;
  needsReconnect?: boolean;
  tokenExpiresAt?: Date | string | null;
  trustScore?: number;
  trustComputedAt?: Date | string | null;
  trustDataSource?: "heuristic" | "provider";
  trustFactors?: TrustFactorPayload[];
  trustSignals?: {
    viewsFollowersRatio?: number;
    engagementStabilityIndex?: number | null;
    engagementRateByReach?: number | null;
  } | null;
  trustSyncMeta?: { provider?: string; postSampleSize?: number; syncedAt?: Date | string | null } | null;
  metaUserAccessToken?: string;
  metaPageAccessToken?: string;
  metaPageId?: string;
  instagramBusinessAccountId?: string;
};

const toPayload = (a: AccountDoc): AccountPayload => ({
  id: a.id,
  platform: a.platform,
  handle: a.handle,
  url: a.url ?? undefined,
  profilePictureUrl: a.profilePictureUrl ?? undefined,
  followers: a.followers ?? 0,
  engagementRate: a.engagementRate ?? 0,
  avgViews: a.avgViews ?? 0,
  avgLikes: a.avgLikes ?? 0,
  growth: a.growth ?? 0,
  verified: !!a.verified,
  connectedAt: new Date(a.connectedAt).toISOString(),
  lastSyncedAt: new Date(a.lastSyncedAt).toISOString(),
  needsReconnect: !!a.needsReconnect,
  tokenExpiresAt: a.tokenExpiresAt != null ? new Date(a.tokenExpiresAt).toISOString() : undefined,
  trustScore: a.trustScore ?? 0,
  trustComputedAt: a.trustComputedAt != null ? new Date(a.trustComputedAt).toISOString() : undefined,
  trustDataSource: a.trustDataSource ?? "heuristic",
  trustFactors: (a.trustFactors ?? []).map((f) => {
    const obj = typeof (f as any).toObject === "function" ? (f as any).toObject() : f;
    return {
      id: obj.id,
      label: obj.label,
      contribution: obj.contribution,
      summary: obj.summary,
      explanation: obj.explanation,
    };
  }),
  trustSignals: {
    viewsFollowersRatio: a.trustSignals?.viewsFollowersRatio ?? 0,
    engagementStabilityIndex:
      !a.trustSignals ||
      a.trustSignals.engagementStabilityIndex === undefined ||
      a.trustSignals.engagementStabilityIndex === null
        ? null
        : a.trustSignals.engagementStabilityIndex,
    engagementRateByReach:
      !a.trustSignals ||
      a.trustSignals.engagementRateByReach === undefined ||
      a.trustSignals.engagementRateByReach === null
        ? null
        : a.trustSignals.engagementRateByReach,
  },
  trustSyncMeta:
    a.trustSyncMeta?.provider && a.trustSyncMeta.syncedAt
      ? {
          provider: a.trustSyncMeta.provider,
          postSampleSize: a.trustSyncMeta.postSampleSize ?? 0,
          syncedAt: new Date(a.trustSyncMeta.syncedAt).toISOString(),
        }
      : undefined,
});

/**
 * Re-derive the rolled-up creator stats from the connected social accounts.
 * Mutates the creator doc in place; caller is expected to `.save()` it.
 */
const recomputeAggregates = (creator: {
  accounts: AccountDoc[];
  followers: number;
  engagement: number;
  platforms: string[];
  social?: { instagram?: string; tiktok?: string; youtube?: string };
  stats: { totalAudience: number; avgEngagement: number; completedBriefs: number; startingRateUSD: number };
}) => {
  const list = creator.accounts ?? [];
  const followers = list.reduce((s, a) => s + (a.followers ?? 0), 0);
  const engagement =
    list.length > 0
      ? +(list.reduce((s, a) => s + (a.engagementRate ?? 0), 0) / list.length).toFixed(2)
      : 0;
  const platforms = Array.from(new Set(list.map((a) => a.platform)));

  creator.followers = followers;
  creator.engagement = engagement;
  creator.platforms = platforms;
  if (!creator.stats) {
    creator.stats = { totalAudience: 0, avgEngagement: 0, completedBriefs: 0, startingRateUSD: 0 };
  }
  creator.stats.totalAudience = followers;
  creator.stats.avgEngagement = engagement;

  // Keep the legacy `social.{ig,tt,yt}` flat fields in sync so the public
  // profile + creator search continue to render handles correctly.
  creator.social = {
    instagram: list.find((a) => a.platform === "instagram")?.handle,
    tiktok: list.find((a) => a.platform === "tiktok")?.handle,
    youtube: list.find((a) => a.platform === "youtube")?.handle,
  };
};

const findCreator = async (userId: Types.ObjectId) => {
  const creator = await CreatorModel.findOne({ userId });
  if (!creator) throw ApiError.notFound("Creator profile not found");
  return creator;
};

const checkGlobalUniqueness = async (
  excludeCreatorId: Types.ObjectId,
  platform: string,
  handle: string,
  providerId?: { key: string; value: string }
) => {
  const normalizedHandle = handle.toLowerCase().replace(/^@/, "").trim();

  const query: any = {
    _id: { $ne: excludeCreatorId },
    $or: [
      {
        accounts: {
          $elemMatch: {
            platform,
            handle: normalizedHandle,
          },
        },
      },
    ],
  };

  if (providerId?.value) {
    query.$or.push({
      accounts: {
        $elemMatch: {
          platform,
          [providerId.key]: providerId.value,
        },
      },
    });
  }

  const existing = await CreatorModel.findOne(query).lean();
  if (existing) {
    throw ApiError.conflict(
      `This ${platform} account is already connected to another creator profile.`
    );
  }
};

const creatorAccountsRedirectBase = () => `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/creator/accounts`;

const upsertVerifiedInstagramAccount = async (
  creator: Awaited<ReturnType<typeof findCreator>>,
  profile: { username?: string; id: string; followers_count?: number; follows_count?: number; media_count?: number; profile_picture_url?: string },
  tokens?: { userAccessToken?: string; pageAccessToken?: string; pageId?: string; igBusinessAccountId?: string; tokenExpiresAt?: Date },
) => {
  const handle = (profile.username ?? profile.id).replace(/^@/, "").trim();
  await checkGlobalUniqueness(creator._id, "instagram", handle, {
    key: "instagramBusinessAccountId",
    value: profile.id,
  });
  const url = profile.username ? `https://instagram.com/${profile.username}` : undefined;
  const now = new Date();

  const followers = profile.followers_count ?? 0;
  let avgLikes = 0;
  let avgViews = 0;
  let engagementRate = 0;
  let engagementRateByReach: number | null = null;
  let postEngagementCv = 0;
  let postSampleSize = 0;

  const igId = tokens?.igBusinessAccountId ?? profile.id;
  const accessToken = tokens?.pageAccessToken ?? tokens?.userAccessToken;

  if (accessToken && igId) {
    try {
      // Preferred: account-level Meta insights (managed account ER formulas).
      const managed = await fetchInstagramManagedAccountAnalytics(igId, accessToken, {
        preferInstagramHost: true,
        period: "week",
      });
      engagementRate = managed.engagementRate;
      engagementRateByReach = managed.engagementRateByReach;
      avgViews = managed.reach;
      avgLikes = managed.totalInteractions;
      postSampleSize = managed.mediaCount;
    } catch (err) {
      // Fallback: post-level media sample when account insights are unavailable.
      try {
        const stats = await fetchInstagramLoginAnalytics(accessToken, followers);
        avgLikes = stats.avgLikes;
        avgViews = stats.avgViews;
        engagementRate = stats.engagementRate;
        postEngagementCv = stats.postEngagementCv;
        postSampleSize = stats.postSampleSize;
      } catch {
        // keep zeros
      }
    }
  }

  const payload = {
    platform: "instagram" as const,
    handle,
    url,
    profilePictureUrl: profile.profile_picture_url,
    followers,
    engagementRate,
    avgViews,
    avgLikes,
    verified: true,
    lastSyncedAt: now,
    trustDataSource: "provider" as const,
    trustSyncMeta: {
      provider: "meta_instagram",
      postSampleSize,
      syncedAt: now,
    },
    // Store tokens for daily sync / insights API
    ...(tokens?.userAccessToken ? { metaUserAccessToken: tokens.userAccessToken } : {}),
    ...(tokens?.pageAccessToken ? { metaPageAccessToken: tokens.pageAccessToken } : {}),
    ...(tokens?.pageId ? { metaPageId: tokens.pageId } : {}),
    ...(tokens?.igBusinessAccountId ? { instagramBusinessAccountId: tokens.igBusinessAccountId } : {}),
    ...(tokens?.tokenExpiresAt ? { tokenExpiresAt: tokens.tokenExpiresAt } : {}),
    needsReconnect: false,
  };

  const idx = (creator.accounts ?? []).findIndex((a) => a.platform === "instagram");
  if (idx >= 0) {
    Object.assign(creator.accounts[idx], payload);
    applyTrustToAccount(creator.accounts[idx] as never, { postEngagementCv });
    if (engagementRateByReach != null) {
      const signals = (creator.accounts[idx] as AccountDoc).trustSignals ?? {
        viewsFollowersRatio: 0,
        engagementStabilityIndex: null,
        engagementRateByReach: null,
      };
      (creator.accounts[idx] as AccountDoc).trustSignals = {
        ...signals,
        engagementRateByReach,
      };
    }
  } else {
    creator.accounts.push({ ...payload, connectedAt: now } as never);
    const last = creator.accounts[creator.accounts.length - 1];
    applyTrustToAccount(last as never, { postEngagementCv });
    if (engagementRateByReach != null) {
      const signals = (last as AccountDoc).trustSignals ?? {
        viewsFollowersRatio: 0,
        engagementStabilityIndex: null,
        engagementRateByReach: null,
      };
      (last as AccountDoc).trustSignals = {
        ...signals,
        engagementRateByReach,
      };
    }
  }
  recomputeAggregates(creator as never);
  creator.markModified("accounts");
  await creator.save();
  const account = creator.accounts.find((a) => a.platform === "instagram")!;
  return toPayload(account as unknown as AccountDoc);
};

const upsertVerifiedFacebookAccount = async (
  creator: Awaited<ReturnType<typeof findCreator>>,
  page: { id: string; name: string; username?: string; fan_count?: number; followers_count?: number; link?: string; picture?: { data?: { url?: string } } },
  tokens?: { userAccessToken?: string; pageAccessToken?: string; tokenExpiresAt?: Date },
) => {
  const handle = (page.username ?? page.name.replace(/\s+/g, "").toLowerCase() ?? page.id).replace(/^@/, "").trim();
  await checkGlobalUniqueness(creator._id, "facebook", handle, {
    key: "metaPageId",
    value: page.id,
  });
  const url = page.link ?? (page.username ? `https://facebook.com/${page.username}` : `https://facebook.com/${page.id}`);
  const now = new Date();

  const followers = page.followers_count ?? page.fan_count ?? 0;
  let avgLikes = 0;
  let engagementRate = 0;
  let postEngagementCv = 0;
  let postSampleSize = 0;

  if (tokens?.pageAccessToken) {
    const stats = await fetchFacebookPageAnalytics(page.id, tokens.pageAccessToken, followers);
    avgLikes = stats.avgLikes;
    engagementRate = stats.engagementRate;
    postEngagementCv = stats.postEngagementCv;
    postSampleSize = stats.postSampleSize;
  }

  const payload = {
    platform: "facebook" as const,
    handle,
    url,
    profilePictureUrl: page.picture?.data?.url,
    followers,
    engagementRate,
    avgLikes,
    avgViews: 0,
    verified: true,
    lastSyncedAt: now,
    trustDataSource: "provider" as const,
    trustSyncMeta: {
      provider: "meta_facebook",
      postSampleSize,
      syncedAt: now,
    },
    // Store tokens for daily sync / insights API
    ...(tokens?.userAccessToken ? { metaUserAccessToken: tokens.userAccessToken } : {}),
    ...(tokens?.pageAccessToken ? { metaPageAccessToken: tokens.pageAccessToken } : {}),
    metaPageId: page.id,
    ...(tokens?.tokenExpiresAt ? { tokenExpiresAt: tokens.tokenExpiresAt } : {}),
    needsReconnect: false,
  };

  const idx = (creator.accounts ?? []).findIndex((a) => a.platform === "facebook");
  if (idx >= 0) {
    Object.assign(creator.accounts[idx], payload);
    applyTrustToAccount(creator.accounts[idx] as never, { postEngagementCv });
  } else {
    creator.accounts.push({ ...payload, connectedAt: now } as never);
    applyTrustToAccount(creator.accounts[creator.accounts.length - 1] as never, { postEngagementCv });
  }
  recomputeAggregates(creator as never);
  creator.markModified("accounts");
  await creator.save();
  const account = creator.accounts.find((a) => a.platform === "facebook")!;
  return toPayload(account as unknown as AccountDoc);
};

const upsertVerifiedYoutubeAccount = async (
  creator: Awaited<ReturnType<typeof findCreator>>,
  channel: {
    id: string;
    title: string;
    customUrl?: string;
    subscriberCount: number;
    viewCount: number;
    videoCount: number;
  },
) => {
  const handle = youtubeChannelHandle(channel);
  await checkGlobalUniqueness(creator._id, "youtube", handle);
  const url = youtubeChannelUrl(channel);
  const avgViews = channel.videoCount > 0 ? Math.round(channel.viewCount / channel.videoCount) : 0;
  const now = new Date();
  const payload = {
    platform: "youtube" as const,
    handle,
    url,
    followers: channel.subscriberCount,
    avgViews,
    verified: true,
    lastSyncedAt: now,
    trustDataSource: "provider" as const,
    trustSyncMeta: {
      provider: "google_youtube",
      postSampleSize: channel.videoCount,
      syncedAt: now,
    },
  };

  const idx = (creator.accounts ?? []).findIndex((a) => a.platform === "youtube");
  if (idx >= 0) {
    Object.assign(creator.accounts[idx], payload);
    applyTrustToAccount(creator.accounts[idx] as never);
  } else {
    creator.accounts.push({ ...payload, connectedAt: now } as never);
    applyTrustToAccount(creator.accounts[creator.accounts.length - 1] as never);
  }
  recomputeAggregates(creator as never);
  creator.markModified("accounts");
  await creator.save();
  const account = creator.accounts.find((a) => a.platform === "youtube")!;
  return toPayload(account as unknown as AccountDoc);
};

const upsertVerifiedXAccount = async (
  creator: Awaited<ReturnType<typeof findCreator>>,
  profile: {
    id: string;
    name: string;
    username: string;
    verified?: boolean;
    public_metrics?: { followers_count?: number; tweet_count?: number };
  },
) => {
  const handle = profile.username.replace(/^@/, "").trim();
  await checkGlobalUniqueness(creator._id, "x", handle);
  const url = xProfileUrl(handle);
  const now = new Date();
  const payload = {
    platform: "x" as const,
    handle,
    url,
    followers: profile.public_metrics?.followers_count ?? 0,
    verified: Boolean(profile.verified),
    lastSyncedAt: now,
    trustDataSource: "provider" as const,
    trustSyncMeta: {
      provider: "x_oauth",
      postSampleSize: profile.public_metrics?.tweet_count ?? 0,
      syncedAt: now,
    },
  };

  const idx = (creator.accounts ?? []).findIndex((a) => a.platform === "x");
  if (idx >= 0) {
    Object.assign(creator.accounts[idx], payload);
    applyTrustToAccount(creator.accounts[idx] as never);
  } else {
    creator.accounts.push({ ...payload, connectedAt: now } as never);
    applyTrustToAccount(creator.accounts[creator.accounts.length - 1] as never);
  }
  recomputeAggregates(creator as never);
  creator.markModified("accounts");
  await creator.save();
  const account = creator.accounts.find((a) => a.platform === "x")!;
  return toPayload(account as unknown as AccountDoc);
};

const upsertVerifiedTwitchAccount = async (
  creator: Awaited<ReturnType<typeof findCreator>>,
  user: { id: string; login: string; display_name: string },
  followers: number,
) => {
  const handle = user.login.replace(/^@/, "").trim();
  await checkGlobalUniqueness(creator._id, "twitch", handle);
  const url = twitchProfileUrl(handle);
  const now = new Date();
  const payload = {
    platform: "twitch" as const,
    handle,
    url,
    followers,
    verified: true,
    lastSyncedAt: now,
    trustDataSource: "provider" as const,
    trustSyncMeta: {
      provider: "twitch_oauth",
      postSampleSize: 0,
      syncedAt: now,
    },
  };

  const idx = (creator.accounts ?? []).findIndex((a) => a.platform === "twitch");
  if (idx >= 0) {
    Object.assign(creator.accounts[idx], payload);
    applyTrustToAccount(creator.accounts[idx] as never);
  } else {
    creator.accounts.push({ ...payload, connectedAt: now } as never);
    applyTrustToAccount(creator.accounts[creator.accounts.length - 1] as never);
  }
  recomputeAggregates(creator as never);
  creator.markModified("accounts");
  await creator.save();
  const account = creator.accounts.find((a) => a.platform === "twitch")!;
  return toPayload(account as unknown as AccountDoc);
};

// ── Routes ──────────────────────────────────────────────────────────────────
socialAccountsRouter.get(
  "/social-accounts/twitch/oauth/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const redirectBase = creatorAccountsRedirectBase();
    if (!code || !state) {
      res.redirect(`${redirectBase}?twitch=error&reason=missing_code`);
      return;
    }
    try {
      const pubId = verifyCreatorTwitchOAuthState(state);
      const userDoc = await UserModel.findOne({ pub_id: pubId }).lean();
      if (!userDoc) throw new Error("User not found");
      const tokens = await exchangeTwitchCode(code);
      const twitchUser = await fetchTwitchUser(tokens.access_token);
      let followers = 0;
      try {
        followers = await fetchTwitchFollowerCount(tokens.access_token, twitchUser.id);
      } catch {
        // Fallback to app access token via twitchProvider
      }
      if (!followers) {
        followers = await twitchProvider.getFollowerCount(twitchUser.id);
      }
      const creator = await findCreator(userDoc._id);
      await upsertVerifiedTwitchAccount(creator, twitchUser, followers);
      res.redirect(`${redirectBase}?twitch=connected`);
    } catch (err) {
      console.error("Twitch creator OAuth callback failed", err);
      const reason = err instanceof Error ? encodeURIComponent(err.message.slice(0, 120)) : "exchange_failed";
      res.redirect(`${redirectBase}?twitch=error&reason=${reason}`);
    }
  }),
);

socialAccountsRouter.get(
  "/social-accounts/twitch/connect",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    if (!isTwitchConfigured()) {
      throw ApiError.businessRule("Twitch connect is not configured. Set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET.");
    }
    const state = signCreatorTwitchOAuthState(req.user!.sub);
    res.json({ url: buildCreatorTwitchOAuthUrl(state) });
  }),
);

socialAccountsRouter.get(
  "/social-accounts/youtube/oauth/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const redirectBase = creatorAccountsRedirectBase();
    if (!code || !state) {
      res.redirect(`${redirectBase}?youtube=error&reason=missing_code`);
      return;
    }
    try {
      const pubId = verifyCreatorYoutubeOAuthState(state);
      const user = await UserModel.findOne({ pub_id: pubId }).lean();
      if (!user) throw new Error("User not found");
      const tokens = await exchangeGoogleCode(code, googleYoutubeRedirectUri());
      const channel = await fetchMyYoutubeChannel(tokens.access_token);
      const creator = await findCreator(user._id);
      await upsertVerifiedYoutubeAccount(creator, channel);
      res.redirect(`${redirectBase}?youtube=connected`);
    } catch (err) {
      console.error("YouTube creator OAuth callback failed", err);
      const reason = err instanceof Error ? encodeURIComponent(err.message.slice(0, 120)) : "exchange_failed";
      res.redirect(`${redirectBase}?youtube=error&reason=${reason}`);
    }
  }),
);

socialAccountsRouter.get(
  "/social-accounts/youtube/connect",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    if (!isGoogleConfigured()) {
      throw ApiError.businessRule("YouTube connect is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
    }
    const state = signCreatorYoutubeOAuthState(req.user!.sub);
    res.json({ url: buildCreatorYoutubeOAuthUrl(state) });
  }),
);

socialAccountsRouter.get(
  "/social-accounts/twitter/oauth/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const redirectBase = creatorAccountsRedirectBase();
    if (!code || !state) {
      res.redirect(`${redirectBase}?x=error&reason=missing_code`);
      return;
    }
    try {
      const decodedState = jwt.decode(state) as { purpose?: string } | null;
      if (decodedState?.purpose === "x_login") {
        const loginState = verifyXLoginState(state);
        const tokens = await exchangeXCode(code, loginState.codeVerifier);
        const profile = await fetchXUserProfile(tokens.access_token);

        if (!profile.id) throw new Error("Missing X user id");

        let user = await UserModel.findOne({ xUserId: profile.id });

        if (!user) {
          if (loginState.mode !== "signup" || !loginState.role) {
            res.redirect(metaLoginErrorUrl("no_account"));
            return;
          }
          const name = profile.name?.trim() || "X User";
          const handle = profile.username ?? profile.id;
          const placeholderEmail = `x_${profile.id}@x.placeholder`;

          const exists = await UserModel.findOne({ email: placeholderEmail }).lean();
          if (exists) {
            res.redirect(metaLoginErrorUrl("email_in_use"));
            return;
          }

          user = await UserModel.create({
            email: placeholderEmail,
            name,
            role: loginState.role,
            xUserId: profile.id,
            authProvider: "x",
            avatarUrl: profile.profile_image_url,
            emailVerifiedAt: new Date(),
          });
          if (loginState.role === "brand") {
            await BrandModel.create({ userId: user._id, name });
          } else {
            await CreatorModel.create({
              userId: user._id,
              name,
              handle: `@${handle}`,
            });
          }
          await WalletModel.create({ userId: user._id });
        }

        const accessToken = signAccess({ sub: user.pub_id, role: user.role as AppRole });
        const refreshTokenId = newId("rti");
        const refreshToken = signRefresh({ sub: user.pub_id, jti: refreshTokenId });

        await UserModel.updateOne(
          { _id: user._id },
          { $push: { refreshTokenIds: refreshTokenId }, $set: { lastLoginAt: new Date() } },
        );

        const ticket = signOAuthExchangeTicket({
          accessToken,
          refreshToken,
          user: toSessionUser(user),
        });
        res.redirect(metaLoginCompleteUrl(ticket));
        return;
      }

      const { pubId, codeVerifier } = verifyCreatorXOAuthState(state);
      const user = await UserModel.findOne({ pub_id: pubId }).lean();
      if (!user) throw new Error("User not found");
      const tokens = await exchangeXCode(code, codeVerifier);
      const profile = await fetchXUserProfile(tokens.access_token);
      const creator = await findCreator(user._id);
      await upsertVerifiedXAccount(creator, profile);
      res.redirect(`${redirectBase}?x=connected`);
    } catch (err) {
      console.error("X OAuth callback failed", err);
      const reason = err instanceof Error ? encodeURIComponent(err.message.slice(0, 120)) : "exchange_failed";
      res.redirect(`${redirectBase}?x=error&reason=${reason}`);
    }
  }),
);

socialAccountsRouter.get(
  "/social-accounts/twitter/connect",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    if (!isXConfigured()) {
      throw ApiError.businessRule("X connect is not configured. Set TWITTER_CLIENT_ID and TWITTER_CLIENT_SECRET.");
    }
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const state = signCreatorXOAuthState(req.user!.sub, codeVerifier);
    res.json({ url: buildCreatorXOAuthUrl(state, codeChallenge) });
  }),
);

socialAccountsRouter.get(
  "/social-accounts/facebook/oauth/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const redirectBase = creatorAccountsRedirectBase();
    if (!code || !state) {
      res.redirect(`${redirectBase}?facebook=error&reason=missing_code`);
      return;
    }
    try {
      const pubId = verifyCreatorFacebookOAuthState(state);
      const user = await UserModel.findOne({ pub_id: pubId }).lean();
      if (!user) throw new Error("User not found");
      const short = await exchangeOAuthCode(code, metaCreatorFacebookSocialOAuthRedirectUri());
      const long = await getLongLivedUserToken(short.access_token);
      const tokenExpiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // ~60 days
      const pages = await listFacebookPages(long.access_token);
      const creator = await findCreator(user._id);
      if (pages.length > 0) {
        for (const page of pages) {
          await upsertVerifiedFacebookAccount(creator, page, {
            userAccessToken: long.access_token,
            pageAccessToken: page.access_token,
            tokenExpiresAt,
          });
        }
      }
      res.redirect(`${redirectBase}?facebook=connected`);
    } catch (err) {
      console.error("Facebook creator OAuth callback failed", err);
      const reason = err instanceof Error ? encodeURIComponent(err.message.slice(0, 120)) : "exchange_failed";
      res.redirect(`${redirectBase}?facebook=error&reason=${reason}`);
    }
  }),
);

socialAccountsRouter.get(
  "/social-accounts/facebook/connect",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    if (!isMetaAppConfigured()) {
      throw ApiError.businessRule("Facebook connect is not configured. Set META_APP_ID and META_APP_SECRET.");
    }
    const state = signCreatorFacebookOAuthState(req.user!.sub);
    res.json({ url: buildCreatorFacebookOAuthUrl(state) });
  }),
);

socialAccountsRouter.get(
  "/social-accounts/instagram/oauth/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const redirectBase = creatorAccountsRedirectBase();

    if (!code || !state) {
      res.redirect(`${redirectBase}?instagram=error&reason=missing_code`);
      return;
    }

    try {
      const pubId = verifyCreatorInstagramOAuthState(state);

      const user = await UserModel.findOne({ pub_id: pubId }).lean();
      if (!user) {
        throw new Error("User not found");
      }

      // --- Native Instagram Login flow (api.instagram.com) ---
      // This retrieves the follower count directly without requiring Facebook Pages.

      const { profile, userAccessToken, tokenExpiresAt } = await exchangeInstagramLoginAuthCode(code, metaCreatorSocialOAuthRedirectUri());

      const creator = await findCreator(user._id);
      await upsertVerifiedInstagramAccount(creator, {
        id: profile.id,
        username: profile.username,
        followers_count: profile.followers_count,
        profile_picture_url: profile.profile_picture_url,
      }, {
        userAccessToken,
        pageAccessToken: userAccessToken,
        pageId: profile.id,
        igBusinessAccountId: profile.id,
        tokenExpiresAt,
      });

      res.redirect(`${redirectBase}?instagram=connected`);
    } catch (err) {
      const reason = err instanceof Error ? encodeURIComponent(err.message.slice(0, 120)) : "exchange_failed";
      res.redirect(`${redirectBase}?instagram=error&reason=${reason}`);
    }
  }),
);

/**
 * Instagram Creator Connect — uses Native Instagram Login API.
 * This is ONLY for fetching follower count without requiring Facebook Login.
 */
socialAccountsRouter.get(
  "/social-accounts/instagram/connect",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    if (!isMetaAppConfigured()) {
      throw ApiError.businessRule(
        "Instagram Creator connect is not configured. Set META_APP_ID and META_APP_SECRET.",
      );
    }
    // Native Instagram Login — basic + insights + comments (CRM comment sync).
    const state = signCreatorInstagramOAuthState(req.user!.sub);
    const url = buildCreatorInstagramOAuthUrl(state);
    res.json({ url });
  }),
);

socialAccountsRouter.get(
  "/social-accounts",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    const creator = await findCreator(req.authUserId!);
    let migrated = false;
    for (const acc of creator.accounts ?? []) {
      if (!acc.trustComputedAt) {
        applyTrustToAccount(acc as never);
        migrated = true;
      }
    }
    if (migrated) await creator.save();
    res.json({
      data: (creator.accounts ?? []).map((raw) => toPayload(raw as unknown as AccountDoc)),
    });
  }),
);

socialAccountsRouter.post(
  "/social-accounts",
  requireAuth,
  requireRole("creator"),
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createSchema>;
    const creator = await findCreator(req.authUserId!);

    if (body.platform === "instagram") {
      throw ApiError.businessRule("Connect Instagram via Meta OAuth using GET /me/social-accounts/instagram/connect");
    }
    if (body.platform === "facebook") {
      throw ApiError.businessRule("Connect Facebook via Meta OAuth using GET /me/social-accounts/facebook/connect");
    }
    if (body.platform === "youtube") {
      throw ApiError.businessRule("Connect YouTube via Google OAuth using GET /me/social-accounts/youtube/connect");
    }
    if (body.platform === "x") {
      throw ApiError.businessRule("Connect X via OAuth using GET /me/social-accounts/twitter/connect");
    }
    if (body.platform === "twitch") {
      throw ApiError.businessRule("Connect Twitch via OAuth using GET /me/social-accounts/twitch/connect");
    }

    if ((creator.accounts ?? []).some((a) => a.platform === body.platform)) {
      throw ApiError.conflict(`${body.platform} account already connected`);
    }

    const handle = body.handle.replace(/^@/, "").trim();
    await checkGlobalUniqueness(creator._id, body.platform, handle);
    const account = {
      platform: body.platform,
      handle,
      url: body.url || undefined,
      followers: body.followers ?? 0,
      engagementRate: body.engagementRate ?? 0,
      avgViews: body.avgViews ?? 0,
      avgLikes: body.avgLikes ?? 0,
      growth: body.growth ?? 0,
      verified: body.verified ?? false,
      connectedAt: new Date(),
      lastSyncedAt: new Date(),
    };

    creator.accounts.push(account as never);
    const created = creator.accounts[creator.accounts.length - 1];
    applyTrustToAccount(created as never, { postEngagementCv: body.postEngagementCv });
    recomputeAggregates(creator as never);
    await creator.save();

    res.status(201).json(toPayload(created as AccountDoc));
  }),
);

socialAccountsRouter.patch(
  "/social-accounts/:id",
  requireAuth,
  requireRole("creator"),
  validate({ body: updateSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof updateSchema>;
    const creator = await findCreator(req.authUserId!);
    const idx = (creator.accounts ?? []).findIndex((a) => a.id === req.params.id);
    if (idx === -1) throw ApiError.notFound("Account not found");

    const acc = creator.accounts[idx];
    if (body.platform && body.platform !== acc.platform) {
      const conflict = creator.accounts.some(
        (a, i) => i !== idx && a.platform === body.platform,
      );
      if (conflict) throw ApiError.conflict(`${body.platform} account already connected`);
    }

    const targetPlatform = body.platform !== undefined ? body.platform : acc.platform;
    const targetHandle = body.handle !== undefined ? body.handle.replace(/^@/, "").trim() : acc.handle;

    if (body.platform !== undefined || body.handle !== undefined) {
      await checkGlobalUniqueness(creator._id, targetPlatform, targetHandle);
    }

    if (body.platform !== undefined) acc.platform = body.platform;
    if (body.handle !== undefined) acc.handle = body.handle.replace(/^@/, "").trim();
    if (body.url !== undefined) acc.url = body.url || undefined;
    if (body.followers !== undefined) acc.followers = body.followers;
    if (body.engagementRate !== undefined) acc.engagementRate = body.engagementRate;
    if (body.avgViews !== undefined) acc.avgViews = body.avgViews;
    if (body.avgLikes !== undefined) acc.avgLikes = body.avgLikes;
    if (body.growth !== undefined) acc.growth = body.growth;
    if (body.verified !== undefined) acc.verified = body.verified;
    acc.lastSyncedAt = new Date();

    applyTrustToAccount(acc as never, {
      postEngagementCv: body.postEngagementCv,
    });
    recomputeAggregates(creator as never);
    await creator.save();
    res.json(toPayload(creator.accounts[idx] as AccountDoc));
  }),
);

socialAccountsRouter.delete(
  "/social-accounts/:id",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    const creator = await findCreator(req.authUserId!);
    const before = creator.accounts.length;
    creator.accounts = creator.accounts.filter((a) => a.id !== req.params.id) as never;
    if (creator.accounts.length === before) throw ApiError.notFound("Account not found");
    recomputeAggregates(creator as never);
    await creator.save();
    res.status(204).end();
  }),
);

socialAccountsRouter.post(
  "/social-accounts/:id/refresh",
  requireAuth,
  requireRole("creator"),
  asyncHandler(async (req, res) => {
    const creator = await findCreator(req.authUserId!);
    const idx = creator.accounts.findIndex((a) => a.id === req.params.id);
    if (idx === -1) throw ApiError.notFound("Account not found");

    // No external OAuth integration yet — nudge the growth metric so the UI
    // reflects "fresh" data and bump `lastSyncedAt`. Replace this with a real
    // platform fetch once we wire the OAuth providers.
    const acc = creator.accounts[idx];

    if (
      acc.platform === "instagram" &&
      acc.instagramBusinessAccountId &&
      (acc.metaPageAccessToken || acc.metaUserAccessToken)
    ) {
      try {
        const token = acc.metaPageAccessToken ?? acc.metaUserAccessToken!;
        const preferInstagramHost = acc.trustSyncMeta?.provider === "meta_instagram";
        const managed = await fetchInstagramManagedAccountAnalytics(
          acc.instagramBusinessAccountId,
          token,
          { preferInstagramHost, period: "week" },
        );
        acc.followers = managed.followers;
        acc.engagementRate = managed.engagementRate;
        acc.avgViews = managed.reach;
        acc.avgLikes = managed.totalInteractions;
        acc.lastSyncedAt = new Date();
        acc.trustDataSource = "provider";
        (acc as AccountDoc).trustSyncMeta = {
          provider: preferInstagramHost ? "meta_instagram" : "meta_instagram_graph",
          postSampleSize: managed.mediaCount,
          syncedAt: new Date(),
        };
        applyTrustToAccount(acc as never);
        (acc as AccountDoc).trustSignals = {
          ...((acc as AccountDoc).trustSignals ?? {
            viewsFollowersRatio: 0,
            engagementStabilityIndex: null,
            engagementRateByReach: null,
          }),
          engagementRateByReach: managed.engagementRateByReach,
        };
        creator.markModified("accounts");
        recomputeAggregates(creator as never);
        await creator.save();
        res.json(toPayload(creator.accounts[idx] as AccountDoc));
        return;
      } catch (err) {
        console.warn("Instagram account refresh via Meta insights failed, falling back", err);
      }
    }

    if (acc.platform === "twitch" && env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET) {
      try {
        const profile = await twitchProvider.getProfile(acc.handle);
        if (profile) {
          acc.followers = profile.followers ?? acc.followers;
          acc.lastSyncedAt = new Date();
          (acc as AccountDoc).trustSyncMeta = {
            provider: "twitch_helix_api",
            postSampleSize: 0,
            syncedAt: new Date(),
          };
          creator.markModified("accounts");
          recomputeAggregates(creator as never);
          await creator.save();
          res.json(toPayload(creator.accounts[idx] as AccountDoc));
          return;
        }
      } catch (err) {
        console.warn("Twitch account refresh via Helix API failed, falling back to snapshot", err);
      }
    }

    const snap = await fetchDummySocialSnapshot({
      platform: acc.platform,
      handle: acc.handle,
    });
    acc.followers = snap.followers;
    acc.avgViews = snap.avgViews;
    acc.avgLikes = snap.avgLikes;
    acc.engagementRate = snap.engagementRate;
    acc.growth = snap.growth;
    acc.verified = snap.verified;
    acc.lastSyncedAt = new Date();
    applyTrustToAccount(acc as never, { postEngagementCv: snap.postEngagementCv });
    (acc as AccountDoc).trustSyncMeta = {
      provider: "dummy_social_api",
      postSampleSize: snap.syntheticPostSampleSize,
      syncedAt: new Date(),
    };
    creator.markModified("accounts");

    recomputeAggregates(creator as never);
    await creator.save();
    res.json(toPayload(creator.accounts[idx] as AccountDoc));
  }),
);
