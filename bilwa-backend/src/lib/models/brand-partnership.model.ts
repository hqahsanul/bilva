import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const BrandPartnershipSchema = new Schema(
  {
    pub_id: pubIdField("bpt"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 10_000, default: "" },
    amountUSD: { type: Number, min: 0, default: 0 },
    termMonths: { type: Number, min: 1, max: 120, default: 12 },
    partnershipType: {
      type: String,
      enum: ["standard", "ambassador", "affiliate"],
      default: "standard",
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "active", "paused", "ended"],
      default: "pending",
      index: true,
    },
    proposedBy: { type: String, enum: ["brand", "creator"], required: true },
    threadId: { type: Schema.Types.ObjectId, ref: 'Thread', index: true },
    startsAt: Date,
    endsAt: Date,
    renewalAt: { type: Date, index: true },
    autoRenew: { type: Boolean, default: false },
    slaResponseDays: { type: Number, min: 0, max: 90 },
    respondedAt: Date,
  },
  { timestamps: true},
);

BrandPartnershipSchema.index(
  { brandId: 1, creatorId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ["pending", "active", "paused"] } } },
);

export type BrandPartnership = InferSchemaType<typeof BrandPartnershipSchema> & { _id: Types.ObjectId; pub_id: string };
export const BrandPartnershipModel = model<BrandPartnership>("BrandPartnership", BrandPartnershipSchema);
