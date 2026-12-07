import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { metaApiPublicUrl } from "../meta/graph.js";

export const TWITCH_OAUTH_SCOPES = ["user:read:email", "moderator:read:followers"].join(" ");

export function isTwitchConfigured() {
  return Boolean(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET);
}

export function twitchOAuthRedirectUri() {
  return (
    env.TWITCH_REDIRECT_URI ??
    env.TWITCH_OAUTH_REDIRECT_URI ??
    `${metaApiPublicUrl()}/v1/me/social-accounts/twitch/oauth/callback`
  );
}

export function twitchClientId() {
  return env.TWITCH_CLIENT_ID!;
}

export function signCreatorTwitchOAuthState(userPubId: string) {
  return jwt.sign({ sub: userPubId, purpose: "creator_twitch_social" }, env.JWT_ACCESS_SECRET, {
    expiresIn: "15m",
  });
}

export function verifyCreatorTwitchOAuthState(state: string): string {
  const payload = jwt.verify(state, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
  if (payload.purpose !== "creator_twitch_social" || !payload.sub) throw new Error("Invalid OAuth state");
  return payload.sub;
}

export function buildCreatorTwitchOAuthUrl(state: string) {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: twitchClientId(),
    redirect_uri: twitchOAuthRedirectUri(),
    scope: TWITCH_OAUTH_SCOPES,
    state,
  });
  return `https://id.twitch.tv/oauth2/authorize?${params.toString()}`;
}

export type TwitchTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string[];
  token_type?: string;
};

export async function exchangeTwitchCode(code: string) {
  const body = new URLSearchParams({
    client_id: twitchClientId(),
    client_secret: env.TWITCH_CLIENT_SECRET!,
    code,
    grant_type: "authorization_code",
    redirect_uri: twitchOAuthRedirectUri(),
  });
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await res.json()) as TwitchTokenResponse & { message?: string; status?: number };
  if (!res.ok || !data.access_token) {
    throw new Error(data.message ?? "Twitch token exchange failed");
  }
  return data;
}

export type TwitchUser = {
  id: string;
  login: string;
  display_name: string;
  profile_image_url?: string;
  description?: string;
  email?: string;
};

export async function fetchTwitchUser(accessToken: string) {
  const res = await fetch("https://api.twitch.tv/helix/users", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Client-Id": twitchClientId(),
    },
  });
  const json = (await res.json()) as { data?: TwitchUser[]; message?: string };
  if (!res.ok || !json.data?.[0]?.id) {
    throw new Error(json.message ?? "Failed to load Twitch profile");
  }
  return json.data[0]!;
}

export async function fetchTwitchFollowerCount(accessToken: string, broadcasterId: string) {
  const params = new URLSearchParams({ broadcaster_id: broadcasterId, first: "1" });
  const res = await fetch(`https://api.twitch.tv/helix/channels/followers?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Client-Id": twitchClientId(),
    },
  });
  const json = (await res.json()) as { total?: number; message?: string };
  if (!res.ok) return 0;
  return json.total ?? 0;
}

export function twitchProfileUrl(login: string) {
  return `https://www.twitch.tv/${login.replace(/^@/, "")}`;
}
