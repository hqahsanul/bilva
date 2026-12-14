import type { NextFunction, Request, Response } from "express";
import { getRedis } from "../cache/redis.js";
import { ApiError } from "../errors/index.js";
import { env } from "../config/env.js";

interface RateLimitOpts {
  bucket: string;
  windowSeconds: number;
  max: number;
  keyResolver?: (req: Request) => string;
}

export const rateLimit = (opts: RateLimitOpts) => async (req: Request, res: Response, next: NextFunction) => {
  if (env.RATE_LIMIT_DISABLED && env.NODE_ENV !== "production") return next();
  try {
    const key = opts.keyResolver?.(req) ?? req.ip ?? "anon";
    const redisKey = `rl:${opts.bucket}:${key}`;
    const r = getRedis();
    const tx = r.multi();
    tx.incr(redisKey);
    tx.expire(redisKey, opts.windowSeconds, "NX");
    const [[err, count], [expiryError]] = (await tx.exec()) as [unknown, number][];
    if (err || expiryError) throw new Error("Throttle store unavailable");
    const remaining = Math.max(0, opts.max - count);
    res.setHeader("RateLimit-Limit", String(opts.max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    if (count > opts.max) return next(ApiError.rateLimited());
    next();
  } catch {
    if (/otp|signup|admin|login/.test(opts.bucket)) return next(ApiError.rateLimited());
    next();
  }
};
