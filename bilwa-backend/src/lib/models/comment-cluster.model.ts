import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { COMMENT_PRIORITIES } from "./content-comment.model.js";

export const CLUSTER_TYPES = [
  "content_request",
  "question",
  "complaint",
  "purchase_intent",
  "brand_mention",
  "collaboration",
] as const;

const CommentClusterSchema = new Schema(
  {
    pub_id: pubIdField("ccl"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    clusterType: { type: String, enum: CLUSTER_TYPES, required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    topic: { type: String, default: "" },
    commentCount: { type: Number, default: 0 },
    uniqueUserCount: { type: Number, default: 0 },
    affectedPostsCount: { type: Number, default: 0 },
    growthRate: { type: Number, default: 0 },
    intelligenceScore: { type: Number, default: 0, min: 0, max: 100 },
    priority: { type: String, enum: COMMENT_PRIORITIES, default: "medium", index: true },
    confidence: { type: Number, default: 0, min: 0, max: 1 },
    representativeComments: { type: [String], default: [] },
    commentIds: { type: [Schema.Types.ObjectId], default: [] },
    scores: {
      demand: { type: Number, default: 0 },
      growth: { type: Number, default: 0 },
      uniqueUsers: { type: Number, default: 0 },
      engagement: { type: Number, default: 0 },
      recency: { type: Number, default: 0 },
      confidence: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

CommentClusterSchema.index({ creatorId: 1, clusterType: 1, intelligenceScore: -1 });
CommentClusterSchema.index({ creatorId: 1, priority: 1, intelligenceScore: -1 });

export type CommentCluster = InferSchemaType<typeof CommentClusterSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const CommentClusterModel = model<CommentCluster>("CommentCluster", CommentClusterSchema);
