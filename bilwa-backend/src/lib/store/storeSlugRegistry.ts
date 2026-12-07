import { Types } from "mongoose";
import { getRedis } from "../cache/redis.js";
import { ApiError } from "../errors/index.js";
import { logger } from "../logger/index.js";
import { StorePageModel } from "../models/store-page.model.js";

export const LINKME_SLUG_SET_KEY = "linkme:slugs:taken";

const RESERVED_SLUGS = new Set([
  "store",
  "account",
  "auth",
  "admin",
  "api",
  "shop",
  "login",
  "signup",
  "www",
  "app",
  "help",
  "support",
  "billing",
  "settings",
  "static",
  "assets",
  "public",
  "health",
  "me",
  "new",
  "edit",
  "preview",
]);

let slugCacheWarmed = false;

export const normalizeStoreSlug = (input: string) =>
  input
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "store";

export function isReservedStoreSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

async function warmSlugCacheFromMongo(): Promise<void> {
  if (slugCacheWarmed) return;
  try {
    const redis = getRedis();
    const count = await redis.scard(LINKME_SLUG_SET_KEY);
    if (count > 0) {
      slugCacheWarmed = true;
      return;
    }
    const rows = await StorePageModel.find({}).select("slug").lean();
    if (rows.length > 0) {
      const slugs = rows.map((r) => r.slug).filter(Boolean);
      if (slugs.length > 0) await redis.sadd(LINKME_SLUG_SET_KEY, ...slugs);
    }
    slugCacheWarmed = true;
  } catch (err) {
    logger.warn("linkme slug cache warm failed", {
      err: err instanceof Error ? err.message : String(err),
    });
  }
}

async function redisIsSlugTaken(slug: string): Promise<boolean | null> {
  try {
    await warmSlugCacheFromMongo();
    const redis = getRedis();
    return (await redis.sismember(LINKME_SLUG_SET_KEY, slug)) === 1;
  } catch (err) {
    logger.warn("linkme slug redis check failed", {
      err: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function markStoreSlugTaken(slug: string): Promise<void> {
  try {
    const redis = getRedis();
    await redis.sadd(LINKME_SLUG_SET_KEY, slug);
  } catch (err) {
    logger.warn("linkme slug redis mark failed", {
      slug,
      err: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function markStoreSlugReleased(slug: string): Promise<void> {
  if (!slug) return;
  try {
    const redis = getRedis();
    await redis.srem(LINKME_SLUG_SET_KEY, slug);
  } catch (err) {
    logger.warn("linkme slug redis release failed", {
      slug,
      err: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function syncStoreSlugRegistry(oldSlug: string | undefined, newSlug: string): Promise<void> {
  if (oldSlug && oldSlug !== newSlug) await markStoreSlugReleased(oldSlug);
  await markStoreSlugTaken(newSlug);
}

export type StoreSlugAvailability = {
  slug: string;
  available: boolean;
  reason?: "invalid" | "reserved" | "taken" | "unchanged";
};

export async function checkStoreSlugAvailability(
  slugInput: string,
  options?: { excludeUserId?: Types.ObjectId; currentSlug?: string },
): Promise<StoreSlugAvailability> {
  const slug = normalizeStoreSlug(slugInput);
  const current = options?.currentSlug?.toLowerCase();

  if (slug.length < 2) return { slug, available: false, reason: "invalid" };
  if (isReservedStoreSlug(slug)) return { slug, available: false, reason: "reserved" };
  if (current && slug === current) return { slug, available: true, reason: "unchanged" };

  const redisTaken = await redisIsSlugTaken(slug);
  if (redisTaken === true) {
    const owner = await StorePageModel.findOne({ slug }).select("userId").lean();
    if (owner && options?.excludeUserId && owner.userId.equals(options.excludeUserId)) {
      return { slug, available: true };
    }
    return { slug, available: false, reason: "taken" };
  }

  const existing = await StorePageModel.findOne({ slug }).select("userId").lean();
  if (existing) {
    await markStoreSlugTaken(slug);
    if (options?.excludeUserId && existing.userId.equals(options.excludeUserId)) {
      return { slug, available: true };
    }
    return { slug, available: false, reason: "taken" };
  }

  if (redisTaken === null) {
    // Redis unavailable — Mongo already checked above.
  }

  return { slug, available: true };
}

export async function assertStoreSlugAvailable(
  slugInput: string,
  options?: { excludeUserId?: Types.ObjectId; currentSlug?: string },
): Promise<string> {
  const result = await checkStoreSlugAvailability(slugInput, options);
  if (!result.available) {
    const msg =
      result.reason === "reserved"
        ? "That username is reserved"
        : result.reason === "invalid"
          ? "Username must be at least 2 characters (letters, numbers, hyphens)"
          : "That username is already taken";
    throw ApiError.conflict(msg);
  }
  return result.slug;
}

export async function uniqueStoreSlug(base: string, excludeUserId?: Types.ObjectId): Promise<string> {
  const root = normalizeStoreSlug(base);
  for (let n = 0; n < 50; n++) {
    const candidate = n === 0 ? root : `${root}-${n + 1}`;
    const { available } = await checkStoreSlugAvailability(candidate, { excludeUserId });
    if (available) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}
