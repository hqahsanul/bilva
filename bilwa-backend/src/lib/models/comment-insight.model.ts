import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const INSIGHT_TYPES = [
  "content_request",
  "question",
  "complaint",
  "purchase_intent",
  "brand_opportunity",
  "collaboration_request",
  "sentiment_shift",
  "weekly_summary",
] as const;

const CommentInsightSchema = new Schema(
  {
    pub_id: pubIdField("cin"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: INSIGHT_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, default: "" },
    score: { type: Number, default: 0, min: 0, max: 100 },
    evidenceCount: { type: Number, default: 0 },
    clusterId: { type: Schema.Types.ObjectId, ref: "CommentCluster", default: null },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

CommentInsightSchema.index({ creatorId: 1, type: 1, createdAt: -1 });

export type CommentInsight = InferSchemaType<typeof CommentInsightSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const CommentInsightModel = model<CommentInsight>("CommentInsight", CommentInsightSchema);
