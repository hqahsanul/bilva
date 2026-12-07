import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const ShortLinkSchema = new Schema(
  {
    pub_id: pubIdField("shl"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    code: { type: String, required: true, trim: true, lowercase: true },
    targetUrl: { type: String, required: true, trim: true },
    title: { type: String, trim: true, maxlength: 160 },
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true},
);

ShortLinkSchema.index({ code: 1 }, { unique: true });
ShortLinkSchema.index({ userId: 1, createdAt: -1 });

export type ShortLink = InferSchemaType<typeof ShortLinkSchema> & { _id: Types.ObjectId; pub_id: string };
export const ShortLinkModel = model<ShortLink>("ShortLink", ShortLinkSchema);
