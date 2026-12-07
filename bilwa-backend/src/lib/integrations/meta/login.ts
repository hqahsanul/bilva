import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import {
  exchangeInstagramOAuthCode,
  exchangeOAuthCode,
  getLongLivedInstagramToken,
  getLongLivedUserToken,
  instagramApiBase,
  instagramGraphBase,
  instagramAppId,
  isInstagramStoreConfigured,
  isMetaAppConfigured,
  metaApiPublicUrl,
  metaGraphBase,
} from "./graph.js";

const LOGIN_SCOPES = ["public_profile"].join(",");
const INSTAGRAM_LOGIN_SCOPES = "instagram_business_basic";

export type MetaLoginState = {
  purpose: "meta_login";
  provider: "facebook" | "instagram";
  mode: "signin" | "signup";
  role?: "brand" | "creator";
  redirect?: string;
};

export function signMetaLoginState(payload: Omit<MetaLoginState, "purpose">) {
  console.log("signMetaLoginState>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>", payload)
  return jwt.sign({ ...payload, purpose: "meta_login" as const }, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
}

export function verifyMetaLoginState(state: string): MetaLoginState {
  const decoded = jwt.verify(state, env.JWT_ACCESS_SECRET) as MetaLoginState & { purpose?: string };
  if (decoded.purpose !== "meta_login") throw new Error("Invalid OAuth state");
  return decoded;
}

// ── Facebook Login (auth) ───────────────────────────────────────────────────

export function metaLoginRedirectUri() {
  return `${metaApiPublicUrl()}/v1/auth/oauth/meta/callback`;
}

export function buildMetaLoginOAuthUrl(state: string) {
  if (!isMetaAppConfigured()) throw new Error("Meta login is not configured");
  const params = new URLSearchParams({
    client_id: env.META_APP_ID!,
    redirect_uri: metaLoginRedirectUri(),
    state,
    scope: LOGIN_SCOPES,
    response_type: "code",
  });
  if (env.META_FACEBOOK_LOGIN_CONFIG_ID) {
    params.set("config_id", env.META_FACEBOOK_LOGIN_CONFIG_ID);
    params.delete("scope"); // Rely on Meta Dashboard configuration instead of inline scopes
  }
  return `https://www.facebook.com/${env.META_GRAPH_API_VERSION}/dialog/oauth?${params.toString()}`;
}

// ── Instagram Login (auth) ──────────────────────────────────────────────────

export function instagramLoginRedirectUri() {
  return `${metaApiPublicUrl()}/v1/auth/oauth/instagram/callback`;
}

/**
 * Build Instagram-native OAuth URL for authentication.
 * Uses instagram.com/oauth/authorize (NOT facebook.com/dialog/oauth).
 * Scope: instagram_business_basic (profile only, no analytics tokens stored).
 */
export function buildInstagramLoginOAuthUrl(state: string) {
  if (!isInstagramStoreConfigured()) throw new Error("Instagram login is not configured");
  const params = new URLSearchParams({
    client_id: instagramAppId(),
    redirect_uri: instagramLoginRedirectUri(),
    state,
    scope: INSTAGRAM_LOGIN_SCOPES,
    response_type: "code",
  });
  return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
}

// ── Ticket / completion helpers ─────────────────────────────────────────────

export function metaLoginCompleteUrl(ticket: string) {
  return `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/auth/oauth/complete?ticket=${encodeURIComponent(ticket)}`;
}

export function metaLoginErrorUrl(code: string) {
  return `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/auth/oauth/complete?error=${encodeURIComponent(code)}`;
}

export function signOAuthExchangeTicket(payload: {
  accessToken: string;
  refreshToken: string;
  user: { id: string; name: string; email: string; role: string };
}) {
  return jwt.sign({ ...payload, purpose: "oauth_exchange" }, env.JWT_ACCESS_SECRET, { expiresIn: "3m" });
}

export function verifyOAuthExchangeTicket(ticket: string) {
  const decoded = jwt.verify(ticket, env.JWT_ACCESS_SECRET) as {
    purpose?: string;
    accessToken?: string;
    refreshToken?: string;
    user?: { id: string; name: string; email: string; role: string };
  };
  if (decoded.purpose !== "oauth_exchange" || !decoded.accessToken || !decoded.refreshToken || !decoded.user) {
    throw new Error("Invalid exchange ticket");
  }
  return {
    accessToken: decoded.accessToken,
    refreshToken: decoded.refreshToken,
    user: decoded.user,
  };
}

// ── Profile fetchers ────────────────────────────────────────────────────────

export type MetaProfile = {
  id: string;
  name?: string;
  email?: string;
  picture?: { data?: { url?: string } };
};

export async function fetchMetaProfile(userAccessToken: string) {
  const url = `${metaGraphBase()}/me?fields=id,name,email,picture&access_token=${encodeURIComponent(userAccessToken)}`;
  const res = await fetch(url);
  const data = (await res.json()) as MetaProfile & { error?: { message?: string } };
  if (!res.ok || data.error) throw new Error(data.error?.message ?? "Failed to load Meta profile");
  return data;
}

/** Facebook Login code exchange → long-lived token → profile. */
export async function exchangeMetaLoginCode(code: string) {
  const short = await exchangeOAuthCode(code, metaLoginRedirectUri());
  const long = await getLongLivedUserToken(short.access_token);
  const profile = await fetchMetaProfile(long.access_token);
  return { profile, userAccessToken: long.access_token };
}

export type InstagramLoginProfile = {
  id: string;
  username?: string;
  followers_count?: number;
  profile_picture_url?: string;
};

/**
 * Instagram Login code exchange → short-lived token → profile.
 * Uses api.instagram.com for code exchange (POST, form-encoded).
 * Uses graph.instagram.com/me for profile (user_id, username, followers_count).
 *
 * IMPORTANT: This is ONLY for authentication/basic profile. Never mix with graph.facebook.com
 * or fb_exchange_token — those are for Auto DM.
 */
export async function exchangeInstagramLoginAuthCode(code: string, redirectUri?: string) {
  // 1. Exchange code → short-lived token via api.instagram.com
  const short = await exchangeInstagramOAuthCode(code, redirectUri ?? instagramLoginRedirectUri());

  // 2. Exchange short-lived token → long-lived token via graph.instagram.com
  const long = await getLongLivedInstagramToken(short.access_token);

  // 3. Fetch profile via graph.instagram.com/me using the long-lived token
  const params = new URLSearchParams({
    fields: "id,username,profile_picture_url,followers_count",
    access_token: long.access_token,
  });
  const res = await fetch(`${instagramGraphBase()}/me?${params.toString()}`);

  const data = (await res.json()) as {
    user_id?: string;
    id?: string;
    username?: string;
    followers_count?: number;
    profile_picture_url?: string;
    error?: { message?: string };
  };
  if (!res.ok || data.error) throw new Error(data.error?.message ?? "Failed to fetch Instagram login profile");

  const profile: InstagramLoginProfile = {
    id: String(data.id ?? ""),
    username: data.username,
    followers_count: data.followers_count,
    profile_picture_url: data.profile_picture_url,
  };

  const tokenExpiresAt = new Date(Date.now() + (long.expires_in ?? 60 * 24 * 60 * 60) * 1000);

  return {
    profile,
    userAccessToken: long.access_token,
    tokenExpiresAt,
  };
}

