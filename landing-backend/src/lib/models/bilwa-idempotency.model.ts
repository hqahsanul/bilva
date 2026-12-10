import { Schema, model, type InferSchemaType, type Types } from "mongoose";

/**
 * Stores the first successful response for a caller-supplied Idempotency-Key.
 * A second request with the same actor, scope, and key replays that response
 * instead of creating another order, cart, or wishlist write.
 */
const BilwaIdempotencySchema = new Schema(
  {
    actorId: { type: String, required: true, trim: true },
    scope: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true },
    /** 0 while the first request is still running. */
    status: { type: Number, required: true, default: 0 },
    body: { type: Schema.Types.Mixed, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "bilwa_idempotency_keys" },
);

BilwaIdempotencySchema.index({ actorId: 1, scope: 1, key: 1 }, { unique: true });
BilwaIdempotencySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type BilwaIdempotency = InferSchemaType<typeof BilwaIdempotencySchema> & {
  _id: Types.ObjectId;
};
export const BilwaIdempotencyModel = model<BilwaIdempotency>(
  "BilwaIdempotency",
  BilwaIdempotencySchema,
);
