import type { Response } from "express";
import { getRedis } from "./redis.js";

const DEFAULT_TTL_SECONDS = 30;

export function setPublicCacheHeaders(res: Response, ttlSeconds = DEFAULT_TTL_SECONDS) {
  res.setHeader("Cache-Control", `public, max-age=${ttlSeconds}, stale-while-revalidate=${ttlSeconds * 2}`);
}

export async function readPublicCache<T>(key: string): Promise<T | null> {
  if (process.env.NODE_ENV === "test") return null;
  try {
    const raw = await getRedis().get(`pub:${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writePublicCache(key: string, value: unknown, ttlSeconds = DEFAULT_TTL_SECONDS) {
  if (process.env.NODE_ENV === "test") return null;
  try {
    await getRedis().set(`pub:${key}`, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // A cache miss is safe. The database remains the source of truth.
  }
}

/** Drop cached public payloads after a CMS or catalog write. SCAN avoids blocking Redis. */
export async function bustPublicCache(prefix: string) {
  if (process.env.NODE_ENV === "test") return null;
  try {
    const redis = getRedis();
    let cursor = "0";
    do {
      const [next, keys] = await redis.scan(cursor, "MATCH", `pub:${prefix}*`, "COUNT", 100);
      cursor = next;
      if (keys.length) await redis.del(...keys);
    } while (cursor !== "0");
  } catch {
    // The short TTL still expires stale entries.
  }
}
