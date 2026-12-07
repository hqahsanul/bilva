import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const ReleaseSchema = new Schema(
  {
    id: { type: String, default: () => newId("hrl") },
    amountUSD: { type: Number, required: true, min: 0 },
    releasedAt: { type: Date, default: () => new Date() },
    releasedByUserId: { type: String, required: true },
    note: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const HeaderRentContractSchema = new Schema(
  {
    pub_id: pubIdField("hrn"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    /** Creator social account subdoc id (`acc_…`) when placement is tied to one profile. */
    socialAccountId: { type: String, index: true },
    platform: { type: String, trim: true },
    placement: { type: String, enum: ["header", "bio"], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 10_000, default: "" },
    /** Copy / link the brand wants in header or bio. */
    brandCopy: { type: String, maxlength: 2_000, default: "" },
    totalAmountUSD: { type: Number, required: true, min: 1 },
    escrowHeldUSD: { type: Number, default: 0, min: 0 },
    releasedUSD: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["pending_creator", "active", "suspended", "completed", "cancelled", "declined"],
      default: "pending_creator",
      index: true,
    },
    proposedBy: { type: String, enum: ["brand", "creator"], default: "brand" },
    threadId: { type: Schema.Types.ObjectId, ref: 'Thread', index: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    termMonths: { type: Number, min: 1, max: 120 },
    renewalAt: Date,
    autoRenew: { type: Boolean, default: false },
    suspendedAt: Date,
    suspendReason: { type: String, maxlength: 500 },
    fundedAt: Date,
    releases: { type: [ReleaseSchema], default: [] },
  },
  { timestamps: true},
);

HeaderRentContractSchema.index(
  { brandId: 1, creatorId: 1, placement: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["pending_creator", "active", "suspended"] },
    },
  },
);

HeaderRentContractSchema.index({ creatorId: 1, status: 1, endsAt: 1 });
HeaderRentContractSchema.index({ brandId: 1, status: 1, updatedAt: -1 });

export type HeaderRentContract = InferSchemaType<typeof HeaderRentContractSchema> & { _id: Types.ObjectId; pub_id: string };
export const HeaderRentContractModel = model<HeaderRentContract>(
  "HeaderRentContract",
  HeaderRentContractSchema,
);
