import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const ApiKeySchema = new Schema(
  {
    pub_id: pubIdField("apk"),
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    /** Optional: scope key to an organization. */
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", index: true, sparse: true },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    /** HMAC-SHA256 of the raw API key. The raw key is only shown once on creation. */
    keyHash: { type: String, required: true, index: true },
    /** Prefix of key shown in UI (e.g. "ib_live_abc1"). */
    keyPrefix: { type: String, required: true },
    /** Scopes this key is allowed to access. Empty = all. */
    scopes: { type: [String], default: [] },
    lastUsedAt: Date,
    revokedAt: Date,
    expiresAt: Date,
  },
  { timestamps: true },
);

ApiKeySchema.index({ keyHash: 1 }, { unique: true });

export type ApiKey = InferSchemaType<typeof ApiKeySchema> & { _id: Types.ObjectId; pub_id: string };
export const ApiKeyModel = model<ApiKey>("ApiKey", ApiKeySchema);
