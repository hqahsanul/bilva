import { env } from "../../config/env.js";
import { getRedis } from "../../cache/redis.js";
import { logger } from "../../logger/index.js";
import { twitchClientId } from "./oauth.js";

export type TwitchUserProfile = {
  id: string;
  login: string;
  display_name: string;
  description: string;
  profile_image_url: string;
  offline_image_url: string;
  broadcaster_type: string;
  created_at: string;
  followers?: number;
};

export type TwitchStreamInfo = {
  id: string;
  user_id: string;
  user_login: string;
  user_name: string;
  game_id: string;
  game_name: string;
  type: string;
  title: string;
  viewer_count: number;
  started_at: string;
  thumbnail_url: string;
  is_live: boolean;
};

export type TwitchVideoInfo = {
  id: string;
  stream_id?: string;
  user_id: string;
  user_login: string;
  user_name: string;
  title: string;
  description: string;
  created_at: string;
  published_at: string;
  url: string;
  thumbnail_url: string;
  view_count: number;
  duration: string;
};

export type TwitchClipInfo = {
  id: string;
  url: string;
  embed_url: string;
  broadcaster_id: string;
  broadcaster_name: string;
  creator_id: string;
  creator_name: string;
  title: string;
  view_count: number;
  created_at: string;
  thumbnail_url: string;
  duration: number;
};

export type TwitchAnalytics = {
  profile: TwitchUserProfile;
  followers: number;
  liveStream: TwitchStreamInfo | null;
  recentVideos: TwitchVideoInfo[];
  topClips: TwitchClipInfo[];
};

export interface Provider {
  authenticate(): Promise<string>;
  getProfile(username: string): Promise<TwitchUserProfile | null>;
  getLiveStream(username: string): Promise<TwitchStreamInfo | null>;
  getVideos(userId: string): Promise<TwitchVideoInfo[]>;
  getClips(broadcasterId: string): Promise<TwitchClipInfo[]>;
  getAnalytics(username: string): Promise<TwitchAnalytics | null>;
}

class TwitchProviderImpl implements Provider {
  private inMemoryToken: { token: string; expiresAt: number } | null = null;
  private readonly REDIS_CACHE_KEY = "twitch:app_access_token";

  /**
   * Obtain an App Access Token via Client Credentials Grant.
   * Caches token in Redis (or in-memory) and auto-refreshes before expiry.
   */
  async authenticate(): Promise<string> {
    const clientId = env.TWITCH_CLIENT_ID;
    const clientSecret = env.TWITCH_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error("Twitch Client ID and Client Secret must be configured in environment variables");
    }

    const now = Math.floor(Date.now() / 1000);

    // 1. Check in-memory cache
    if (this.inMemoryToken && this.inMemoryToken.expiresAt > now + 60) {
      return this.inMemoryToken.token;
    }

    // 2. Check Redis cache
    try {
      const redis = getRedis();
      const cached = await redis.get(this.REDIS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as { token: string; expiresAt: number };
        if (parsed.expiresAt > now + 60) {
          this.inMemoryToken = parsed;
          return parsed.token;
        }
      }
    } catch {
      // Redis unavailable - fallback silently
    }

    // 3. Request new Client Credentials App Access Token from Twitch
    logger.info("[TwitchProvider] Requesting new App Access Token via Client Credentials flow");
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    });

    const res = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      token_type?: string;
      message?: string;
    };

    if (!res.ok || !data.access_token) {
      const errMsg = data.message ?? `Twitch Client Credentials failed with status ${res.status}`;
      logger.error("[TwitchProvider] Token error", { status: res.status, message: errMsg });
      throw new Error(errMsg);
    }

    const expiresIn = data.expires_in ?? 3600;
    const expiresAt = now + expiresIn;
    const tokenObj = { token: data.access_token, expiresAt };

    this.inMemoryToken = tokenObj;

    try {
      const redis = getRedis();
      // Cache in Redis until 60 seconds before expiration
      const ttlSec = Math.max(10, expiresIn - 60);
      await redis.set(this.REDIS_CACHE_KEY, JSON.stringify(tokenObj), "EX", ttlSec);
    } catch {
      // Ignore cache write errors
    }

    return data.access_token;
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const token = await this.authenticate();
    return {
      Authorization: `Bearer ${token}`,
      "Client-Id": twitchClientId(),
    };
  }

  /**
   * Fetch a user profile by Twitch login/username.
   */
  async getProfile(username: string): Promise<TwitchUserProfile | null> {
    const cleanLogin = username.trim().toLowerCase().replace(/^@/, "");
    if (!cleanLogin) return null;

    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(cleanLogin)}`, {
        headers,
      });

      if (!res.ok) {
        logger.warn("[TwitchProvider] Profile fetch failed", { login: cleanLogin, status: res.status });
        return null;
      }

      const json = (await res.json()) as { data?: TwitchUserProfile[] };
      const user = json.data?.[0];
      if (!user) return null;

      const followers = await this.getFollowerCount(user.id);
      return {
        ...user,
        followers,
      };
    } catch (err) {
      logger.error("[TwitchProvider] Error in getProfile", { username: cleanLogin, err });
      return null;
    }
  }

  /**
   * Get broadcaster total follower count via Helix channels/followers endpoint.
   */
  async getFollowerCount(broadcasterId: string): Promise<number> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(
        `https://api.twitch.tv/helix/channels/followers?broadcaster_id=${encodeURIComponent(broadcasterId)}&first=1`,
        { headers },
      );
      if (!res.ok) return 0;
      const json = (await res.json()) as { total?: number };
      return json.total ?? 0;
    } catch {
      return 0;
    }
  }

  /**
   * Get live stream information by Twitch login/username.
   */
  async getLiveStream(username: string): Promise<TwitchStreamInfo | null> {
    const cleanLogin = username.trim().toLowerCase().replace(/^@/, "");
    if (!cleanLogin) return null;

    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(cleanLogin)}`, {
        headers,
      });

      if (!res.ok) return null;
      const json = (await res.json()) as { data?: Omit<TwitchStreamInfo, "is_live">[] };
      const stream = json.data?.[0];
      if (!stream) return null;

      return {
        ...stream,
        is_live: stream.type === "live",
      };
    } catch (err) {
      logger.error("[TwitchProvider] Error in getLiveStream", { username: cleanLogin, err });
      return null;
    }
  }

  /**
   * Get recent videos for a user ID.
   */
  async getVideos(userId: string): Promise<TwitchVideoInfo[]> {
    if (!userId) return [];
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`https://api.twitch.tv/helix/videos?user_id=${encodeURIComponent(userId)}&first=6`, {
        headers,
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: TwitchVideoInfo[] };
      return json.data ?? [];
    } catch (err) {
      logger.error("[TwitchProvider] Error in getVideos", { userId, err });
      return [];
    }
  }

  /**
   * Get top clips for a broadcaster ID.
   */
  async getClips(broadcasterId: string): Promise<TwitchClipInfo[]> {
    if (!broadcasterId) return [];
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`https://api.twitch.tv/helix/clips?broadcaster_id=${encodeURIComponent(broadcasterId)}&first=6`, {
        headers,
      });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: TwitchClipInfo[] };
      return json.data ?? [];
    } catch (err) {
      logger.error("[TwitchProvider] Error in getClips", { broadcasterId, err });
      return [];
    }
  }

  /**
   * Get comprehensive analytics combining profile, live stream, videos, and clips.
   */
  async getAnalytics(username: string): Promise<TwitchAnalytics | null> {
    const profile = await this.getProfile(username);
    if (!profile) return null;

    const [liveStream, recentVideos, topClips] = await Promise.all([
      this.getLiveStream(username),
      this.getVideos(profile.id),
      this.getClips(profile.id),
    ]);

    return {
      profile,
      followers: profile.followers ?? 0,
      liveStream,
      recentVideos,
      topClips,
    };
  }
}

export const twitchProvider = new TwitchProviderImpl();
