import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const ALERT_TYPES = [
  "negative_spike",
  "request_spike",
  "brand_opportunity",
  "purchase_intent",
  "complaint_spike",
  "collaboration_spike",
  "intent_rising",
] as const;

export const ALERT_STATUSES = ["open", "dismissed", "resolved"] as const;

const CommentAlertSchema = new Schema(
  {
    pub_id: pubIdField("cal"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ALERT_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, default: "" },
    threshold: { type: Number, default: 0 },
    actualValue: { type: Number, default: 0 },
    status: { type: String, enum: ALERT_STATUSES, default: "open", index: true },
    triggeredAt: { type: Date, default: Date.now },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

CommentAlertSchema.index({ creatorId: 1, status: 1, triggeredAt: -1 });

export type CommentAlert = InferSchemaType<typeof CommentAlertSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const CommentAlertModel = model<CommentAlert>("CommentAlert", CommentAlertSchema);
