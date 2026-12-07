import { Schema, model, type InferSchemaType, Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const GiftedApplicationSchema = new Schema(
  {
    pub_id: pubIdField("gfa"),
    listingId: { type: Schema.Types.ObjectId, ref: "GiftedListing", required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: "Creator", required: true, index: true },
    status: {
      type: String,
      enum: ["accepted", "cancelled"],
      default: "accepted",
      index: true,
    },
    qrToken: { type: String, required: true, unique: true, index: true },
    scheduledFor: Date,
    scannedAt: Date,
  },
  { timestamps: true },
);

GiftedApplicationSchema.index(
  { listingId: 1, creatorId: 1 },
  { unique: true, partialFilterExpression: { status: "accepted" } },
);

export type GiftedApplication = InferSchemaType<typeof GiftedApplicationSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};

export const GiftedApplicationModel = model<GiftedApplication>(
  "GiftedApplication",
  GiftedApplicationSchema,
);
