import { Schema, model, type InferSchemaType, type Types } from "mongoose";

/**
 * Stores the first successful response for a caller-supplied Idempotency-Key.
 * A second request with the same actor, scope, and key replays that response
 * instead of creating another order, cart, or wishlist write.
 */
const BilvaIdempotencySchema = new Schema(
  {
    actorId: { type: String, required: true, trim: true },
    scope: { type: String, required: true, trim: true },
    digest: String,
    key: { type: String, required: true, trim: true },
    /** 0 while the first request is still running. */
    status: { type: Number, required: true, default: 0 },
    body: { type: Schema.Types.Mixed, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "bilwa_idempotency_keys" },
);

BilvaIdempotencySchema.index({ actorId: 1, scope: 1, key: 1 }, { unique: true });
BilvaIdempotencySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type BilvaIdempotency = InferSchemaType<typeof BilvaIdempotencySchema> & {
  _id: Types.ObjectId;
};
export const BilvaIdempotencyModel = model<BilvaIdempotency>("BilvaIdempotency", BilvaIdempotencySchema);
