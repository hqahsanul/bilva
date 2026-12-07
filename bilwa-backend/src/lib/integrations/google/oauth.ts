import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { metaApiPublicUrl } from "../meta/graph.js";
export const GOOGLE_LOGIN_SCOPES = ["openid", "email", "profile"].join(" ");

export const GOOGLE_YOUTUBE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
].join(" ");

export function isGoogleConfigured() {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function googleLoginRedirectUri() {
  return env.GOOGLE_LOGIN_REDIRECT_URI ?? `${metaApiPublicUrl()}/v1/auth/oauth/google/callback`;
}

export function googleYoutubeRedirectUri() {
  return env.GOOGLE_YOUTUBE_REDIRECT_URI ?? `${metaApiPublicUrl()}/v1/me/social-accounts/youtube/oauth/callback`;
}

export type GoogleLoginState = {
  purpose: "google_login";
  mode: "signin" | "signup";
  role?: "brand" | "creator";
  redirect?: string;
};

export function signGoogleLoginState(payload: Omit<GoogleLoginState, "purpose">) {
  return jwt.sign({ ...payload, purpose: "google_login" as const }, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
}

export function verifyGoogleLoginState(state: string): GoogleLoginState {
  const decoded = jwt.verify(state, env.JWT_ACCESS_SECRET) as GoogleLoginState & { purpose?: string };
  if (decoded.purpose !== "google_login") throw new Error("Invalid OAuth state");
  return decoded;
}

export function signCreatorYoutubeOAuthState(userPubId: string) {
  return jwt.sign({ sub: userPubId, purpose: "creator_yt_social" }, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });
}

export function verifyCreatorYoutubeOAuthState(state: string): string {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
  if (payload.purpose !== "creator_yt_social" || !payload.sub) throw new Error("Invalid OAuth state");
  return payload.sub;
}

export function buildGoogleOAuthUrl(opts: {
  state: string;
  redirectUri: string;
  scopes: string;
  prompt?: "consent" | "select_account";
}) {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    redirect_uri: opts.redirectUri,
    response_type: "code",
    scope: opts.scopes,
    state: opts.state,
    include_granted_scopes: "true",
  });
  if (opts.prompt) params.set("prompt", opts.prompt);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function buildGoogleLoginOAuthUrl(state: string) {
  return buildGoogleOAuthUrl({
    state,
    redirectUri: googleLoginRedirectUri(),
    scopes: GOOGLE_LOGIN_SCOPES,
    prompt: "select_account",
  });
}

export function buildCreatorYoutubeOAuthUrl(state: string) {
  return buildGoogleOAuthUrl({
    state,
    redirectUri: googleYoutubeRedirectUri(),
    scopes: GOOGLE_YOUTUBE_SCOPES,
    prompt: "consent",
  });
}

export type GoogleUserInfo = {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

export type GoogleTokenResponse = {
  access_token: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
};

export async function exchangeGoogleCode(code: string, redirectUri: string) {
  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CLIENT_ID!,
    client_secret: env.GOOGLE_CLIENT_SECRET!,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await res.json()) as GoogleTokenResponse & { error?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description ?? data.error ?? "Google token exchange failed");
  }
  return data;
}

export async function fetchGoogleUserInfo(accessToken: string) {
  const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await res.json()) as GoogleUserInfo & { error?: { message?: string } };
  if (!res.ok || !data.sub) {
    throw new Error(data.error?.message ?? "Failed to load Google profile");
  }
  return data;
}
