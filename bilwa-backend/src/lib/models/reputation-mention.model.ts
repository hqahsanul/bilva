import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { MENTION_SOURCES } from "./social-listening-snapshot.model.js";

const ReputationMentionSchema = new Schema(
  {
    pub_id: pubIdField("rmen"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    monitorId: {
      type: Schema.Types.ObjectId,
      ref: "ReputationMonitor",
      required: true,
      index: true,
    },
    /** Deduplication key — prevents storing the same mention twice. */
    sourceId: { type: String, required: true, trim: true },
    source: { type: String, enum: MENTION_SOURCES, required: true },
    sourceLabel: { type: String, default: "" },
    url: { type: String, default: "" },
    author: { type: String, default: "" },
    authorFollowers: { type: Number, default: 0 },
    title: { type: String, default: "" },
    /** Full mention text (truncated to 1000 chars). */
    body: { type: String, default: "", maxlength: 1000 },
    publishedAt: { type: Date, required: true },
    sentimentLabel: {
      type: String,
      enum: ["positive", "neutral", "negative"],
      default: "neutral",
      index: true,
    },
    sentimentScore: { type: Number, default: 0 },
    /** Estimated reach (upvotes * 12 + views, etc.) */
    estimatedReach: { type: Number, default: 0 },
    /** Influence score 0–10. */
    influence: { type: Number, default: 0 },
    hashtags: { type: [String], default: [] },
    /** Topics extracted by AI / heuristics. */
    topics: { type: [String], default: [] },
    /** Whether this mention triggered an alert. */
    flagged: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

ReputationMentionSchema.index({ monitorId: 1, publishedAt: -1 });
ReputationMentionSchema.index({ creatorId: 1, sentimentLabel: 1, publishedAt: -1 });
ReputationMentionSchema.index({ monitorId: 1, sourceId: 1 }, { unique: true });

export type ReputationMention = InferSchemaType<typeof ReputationMentionSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ReputationMentionModel = model<ReputationMention>(
  "ReputationMention",
  ReputationMentionSchema,
);
