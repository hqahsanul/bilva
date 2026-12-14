import type { Request, Response } from "express";
import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { ApiError } from "../errors/index.js";
import { BilvaIdempotencyModel } from "../models/bilva-idempotency.model.js";

export function requestIdentity(req: Request, scope: string) {
  const key = req.header("idempotency-key")?.trim() || "";
  if (!/^[A-Za-z0-9_.:-]{8,80}$/.test(key)) throw ApiError.badRequest("Provide a valid Idempotency-Key.");
  const actorId = req.user!.sub;
  const digest = createHash("sha256").update(JSON.stringify(req.body)).digest("hex");
  return { actorId, scope, key, digest, checkoutKey: [actorId, scope, key].join("/") };
}

// Mongoose transactionAsyncLocalStorage propagates the session to every write in work.
export async function runIdempotent<T>(
  req: Request,
  res: Response,
  scope: string,
  work: () => Promise<{ status: number; body: T }>,
) {
  const { actorId, scope: action, key, digest } = requestIdentity(req, scope);
  const filter = { actorId, scope: action, key };
  const read = async () => {
    const prior = await BilvaIdempotencyModel.findOne(filter).lean();
    if (!prior) return null;
    if (prior.digest !== digest || !prior.status)
      throw ApiError.conflict("Use a new key for a different request.");
    return { status: prior.status, body: prior.body, replay: true };
  };
  const result = await mongoose.connection
    .transaction(async () => {
      const cached = await read();
      if (cached) return cached;
      const claim = await BilvaIdempotencyModel.create({
        ...filter,
        digest,
        status: 0,
        expiresAt: new Date(Date.now() + 86400000),
      });
      const completed = await work();
      claim.status = completed.status;
      claim.body = completed.body;
      await claim.save();
      return { ...completed, replay: false };
    })
    .catch(async (err) => {
      if (err.code === 11000) {
        const saved = await read();
        if (saved) return saved;
      }
      throw err;
    });
  if (result.replay) res.setHeader("Idempotent-Replay", "true");
  return res.status(result.status).json(result.body);
}
