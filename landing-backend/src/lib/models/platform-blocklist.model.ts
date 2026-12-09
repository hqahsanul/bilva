import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const PlatformBlocklistSchema = new Schema(
  {
    pub_id: pubIdField("blk"),
    kind: { type: String, enum: ["user_id", "email", "email_domain"], required: true, index: true },
    value: { type: String, required: true, trim: true, lowercase: true, index: true },
    reason: { type: String, maxlength: 500 },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true},
);

PlatformBlocklistSchema.index({ kind: 1, value: 1 }, { unique: true });

export type PlatformBlocklist = InferSchemaType<typeof PlatformBlocklistSchema> & { _id: Types.ObjectId; pub_id: string };
export const PlatformBlocklistModel = model<PlatformBlocklist>("PlatformBlocklist", PlatformBlocklistSchema);
