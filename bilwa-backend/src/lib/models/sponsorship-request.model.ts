import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const SponsorshipRequestSchema = new Schema(
  {
    pub_id: pubIdField("spr"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    proposedBy: { type: String, enum: ["brand"], default: "brand" },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, maxlength: 5000 },
    /** One-time offer amount (USD). */
    amountUSD: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "cancelled"],
      default: "pending",
      index: true,
    },
    threadId: { type: Schema.Types.ObjectId, ref: 'Thread', index: true },
    responseMessage: { type: String, maxlength: 2000 },
    paidAt: Date,
    respondedAt: Date,
  },
  { timestamps: true},
);

SponsorshipRequestSchema.index(
  { brandId: 1, creatorId: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);

export type SponsorshipRequest = InferSchemaType<typeof SponsorshipRequestSchema> & { _id: Types.ObjectId; pub_id: string };
export const SponsorshipRequestModel = model<SponsorshipRequest>(
  "SponsorshipRequest",
  SponsorshipRequestSchema,
);
