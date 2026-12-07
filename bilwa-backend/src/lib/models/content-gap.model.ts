import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const GAP_TYPES = [
  "audience_request",
  "under_covered",
  "follow_up",
  "topic_adjacency",
  "format_gap",
] as const;

export const GAP_STATUSES = ["active", "planned", "dismissed", "completed"] as const;
export const GAP_PRIORITIES = ["high", "medium", "low"] as const;

const ContentGapSchema = new Schema(
  {
    pub_id: pubIdField("cgp"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    topic: { type: String, required: true, trim: true },
    gapType: { type: String, enum: GAP_TYPES, required: true },
    priority: { type: String, enum: GAP_PRIORITIES, default: "medium", index: true },
    opportunityScore: { type: Number, required: true, min: 0, max: 100 },
    coverageScore: { type: Number, default: 0 },
    demandScore: { type: Number, default: 0 },
    performanceScore: { type: Number, default: 0 },
    recencyScore: { type: Number, default: 0 },
    confidenceScore: { type: Number, default: 0 },
    status: { type: String, enum: GAP_STATUSES, default: "active", index: true },
    evidence: {
      requestCount: { type: Number, default: 0 },
      uniqueRequesters: { type: Number, default: 0 },
      existingPostsCount: { type: Number, default: 0 },
      relativePerformancePct: { type: Number, default: 0 },
      recentRequestsCount: { type: Number, default: 0 },
      representativeComments: { type: [String], default: [] },
      analysisPeriodDays: { type: Number, default: 90 },
    },
    recommendation: {
      title: { type: String, default: "" },
      preferredFormat: { type: String, default: "Reel / Short" },
      hook: { type: String, default: "" },
      reason: { type: String, default: "" },
      type: { type: String, default: "" },
    },
    sourceAudienceIntentId: { type: Schema.Types.ObjectId, ref: "AudienceIntent", default: null, index: true },
  },
  { timestamps: true },
);

ContentGapSchema.index({ creatorId: 1, opportunityScore: -1 });
ContentGapSchema.index({ creatorId: 1, status: 1, opportunityScore: -1 });

export type ContentGap = InferSchemaType<typeof ContentGapSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ContentGapModel = model<ContentGap>("ContentGap", ContentGapSchema);
