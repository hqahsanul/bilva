import type { Request, Response } from "express";
import { ApiError } from "../errors/index.js";
import { BilwaIdempotencyModel } from "../models/bilwa-idempotency.model.js";

const KEY_PATTERN = /^[A-Za-z0-9_.:-]{8,80}$/;
const TTL_MS = 24 * 60 * 60 * 1000;

function isDuplicateKey(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: number }).code === 11000;
}

/**
 * Runs `work` once per Idempotency-Key. A retry returns the stored response.
 * The key is claimed before the write so two identical requests cannot both insert.
 */
export async function runIdempotent<T>(
  req: Request,
  res: Response,
  scope: string,
  work: () => Promise<{ status: number; body: T }>,
) {
  const key = String(req.header("idempotency-key") || "").trim();
  if (!KEY_PATTERN.test(key)) {
    throw ApiError.badRequest("Idempotency-Key must be 8–80 letters, numbers, or . _ : -");
  }
  const actorId = req.user?.sub || req.ip || "anon";
  const expiresAt = new Date(Date.now() + TTL_MS);

  let prior: { status: number; body: T | null } | null = null;
  try {
    prior = await BilwaIdempotencyModel.findOneAndUpdate(
      { actorId, scope, key },
      { $setOnInsert: { actorId, scope, key, status: 0, body: null, expiresAt } },
      { upsert: true, new: false },
    ).lean<{ status: number; body: T | null } | null>();
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    prior = await BilwaIdempotencyModel.findOne({ actorId, scope, key }).lean<{
      status: number;
      body: T | null;
    } | null>();
  }

  if (prior && prior.status > 0) {
    res.setHeader("Idempotent-Replay", "true");
    return res.status(prior.status).json(prior.body);
  }
  if (prior && prior.status === 0) {
    throw ApiError.conflict("A request with this Idempotency-Key is already in progress");
  }

  try {
    const result = await work();
    await BilwaIdempotencyModel.updateOne(
      { actorId, scope, key },
      { $set: { status: result.status, body: result.body } },
    );
    return res.status(result.status).json(result.body);
  } catch (err) {
    await BilwaIdempotencyModel.deleteOne({ actorId, scope, key, status: 0 });
    throw err;
  }
}
