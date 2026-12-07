import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const COMMENT_PLATFORMS = ["instagram", "youtube", "tiktok", "csv"] as const;
export const COMMENT_INTENTS = [
  "question",
  "content_request",
  "complaint",
  "praise",
  "suggestion",
  "purchase_intent",
  "product_feedback",
  "collaboration_request",
  "support_request",
  "general",
  "spam",
] as const;
export const COMMENT_SENTIMENTS = ["positive", "neutral", "negative", "mixed"] as const;
export const COMMENT_PRIORITIES = ["high", "medium", "low"] as const;

const ContentCommentSchema = new Schema(
  {
    pub_id: pubIdField("ccm"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    contentId: { type: Schema.Types.ObjectId, ref: "ContentItem", default: null, index: true },
    platform: { type: String, enum: COMMENT_PLATFORMS, default: "csv", index: true },
    platformCommentId: { type: String, default: "", trim: true },
    authorId: { type: String, default: "" },
    parentCommentId: { type: String, default: null },
    originalText: { type: String, default: "" },
    text: { type: String, required: true },
    normalizedText: { type: String, default: "" },
    language: { type: String, default: "en" },
    intent: {
      type: String,
      enum: COMMENT_INTENTS,
      default: "general",
    },
    intents: { type: [String], default: [] },
    sentiment: { type: String, enum: COMMENT_SENTIMENTS, default: "neutral", index: true },
    topic: { type: String, default: "" },
    topics: { type: [String], default: [] },
    entities: { type: [String], default: [] },
    priority: { type: String, enum: COMMENT_PRIORITIES, default: "low", index: true },
    priorityReasons: { type: [String], default: [] },
    likes: { type: Number, default: 0 },
    replyCount: { type: Number, default: 0 },
    isSpam: { type: Boolean, default: false, index: true },
    processedAt: { type: Date, default: null },
    analysisModel: { type: String, default: "" },
    analysisVersion: { type: String, default: "1.0" },
    analysisConfidence: { type: Number, default: 0, min: 0, max: 1 },
    publishedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

ContentCommentSchema.index({ creatorId: 1, publishedAt: -1 });
ContentCommentSchema.index({ contentId: 1, publishedAt: -1 });
ContentCommentSchema.index(
  { creatorId: 1, platform: 1, platformCommentId: 1 },
  {
    unique: true,
    partialFilterExpression: { platformCommentId: { $type: "string", $ne: "" } },
  },
);
ContentCommentSchema.index({ creatorId: 1, intent: 1, publishedAt: -1 });
ContentCommentSchema.index({ creatorId: 1, sentiment: 1, publishedAt: -1 });

export type ContentComment = InferSchemaType<typeof ContentCommentSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ContentCommentModel = model<ContentComment>("ContentComment", ContentCommentSchema);
