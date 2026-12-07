import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { metaApiPublicUrl } from "../meta/graph.js";

export const X_OAUTH_SCOPES = ["tweet.read", "users.read", "offline.access"].join(" ");

export function isXConfigured() {
  return Boolean(env.TWITTER_CLIENT_ID && env.TWITTER_CLIENT_SECRET);
}

export function xOAuthRedirectUri() {
  return (
    env.TWITTER_OAUTH_REDIRECT_URI ??
    `${metaApiPublicUrl()}/v1/me/social-accounts/twitter/oauth/callback`
  );
}

export function generatePkcePair() {
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function signCreatorXOAuthState(userPubId: string, codeVerifier: string) {
  return jwt.sign(
    { sub: userPubId, purpose: "creator_x_social", code_verifier: codeVerifier },
    env.JWT_ACCESS_SECRET,
    { expiresIn: "15m" },
  );
}

export function verifyCreatorXOAuthState(state: string): { pubId: string; codeVerifier: string } {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as {
    sub?: string;
    purpose?: string;
    code_verifier?: string;
  };
  if (payload.purpose !== "creator_x_social" || !payload.sub || !payload.code_verifier) {
    throw new Error("Invalid OAuth state");
  }
  return { pubId: payload.sub, codeVerifier: payload.code_verifier };
}

export function buildCreatorXOAuthUrl(state: string, codeChallenge: string) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: env.TWITTER_CLIENT_ID!,
    redirect_uri: xOAuthRedirectUri(),
    scope: X_OAUTH_SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  return `https://x.com/i/oauth2/authorize?${params.toString()}`;
}

export function signXLoginState(
  opts: { mode: "signin" | "signup"; role?: string; redirect?: string },
  codeVerifier: string,
) {
  return jwt.sign(
    { ...opts, purpose: "x_login", code_verifier: codeVerifier },
    env.JWT_ACCESS_SECRET,
    { expiresIn: "15m" },
  );
}

export function verifyXLoginState(state: string) {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as any;
  if (payload.purpose !== "x_login" || !payload.code_verifier) {
    throw new Error("Invalid OAuth state");
  }
  return {
    mode: payload.mode as "signin" | "signup",
    role: payload.role as "brand" | "creator" | undefined,
    redirect: payload.redirect as string | undefined,
    codeVerifier: payload.code_verifier as string,
  };
}

export function buildXLoginOAuthUrl(state: string, codeChallenge: string) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: env.TWITTER_CLIENT_ID!,
    redirect_uri: xOAuthRedirectUri(),
    scope: X_OAUTH_SCOPES,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  return `https://x.com/i/oauth2/authorize?${params.toString()}`;
}

export type XTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
};

export async function exchangeXCode(code: string, codeVerifier: string) {
  const credentials = Buffer.from(`${env.TWITTER_CLIENT_ID!}:${env.TWITTER_CLIENT_SECRET!}`).toString(
    "base64",
  );
  const body = new URLSearchParams({
    code,
    grant_type: "authorization_code",
    redirect_uri: xOAuthRedirectUri(),
    code_verifier: codeVerifier,
  });
  const res = await fetch("https://api.twitter.com/2/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = (await res.json()) as XTokenResponse & { error?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description ?? data.error ?? "X token exchange failed");
  }
  return data;
}

export type XUserProfile = {
  id: string;
  name: string;
  username: string;
  profile_image_url?: string;
  verified?: boolean;
  public_metrics?: {
    followers_count?: number;
    following_count?: number;
    tweet_count?: number;
  };
};

export async function fetchXUserProfile(accessToken: string) {
  const params = new URLSearchParams({
    "user.fields": "profile_image_url,public_metrics,description,verified",
  });
  const res = await fetch(`https://api.twitter.com/2/users/me?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = (await res.json()) as { data?: XUserProfile; errors?: Array<{ message?: string }> };
  if (!res.ok || !json.data?.id) {
    const msg = json.errors?.[0]?.message ?? "Failed to load X profile";
    throw new Error(msg);
  }
  return json.data;
}

export function xProfileUrl(username: string) {
  return `https://x.com/${username.replace(/^@/, "")}`;
}
