import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const COLLABORATION_GOALS = [
  "content_collaboration",
  "cross_promotion",
  "podcast_interview",
  "giveaway",
  "live_session",
  "educational_series",
  "brand_collaboration",
  "event",
  "long_term_partnership",
] as const;

export const ANALYSIS_STATUSES = ["queued", "running", "completed", "failed"] as const;

const CollaborationAnalysisSchema = new Schema(
  {
    pub_id: pubIdField("cfa"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    goal: { type: String, enum: COLLABORATION_GOALS, default: "content_collaboration", index: true },
    filters: {
      platforms: { type: [String], default: [] },
      country: { type: String, default: null },
      minFollowers: { type: Number, default: null },
      maxFollowers: { type: Number, default: null },
    },
    status: { type: String, enum: ANALYSIS_STATUSES, default: "completed", index: true },
    targetProfile: { type: Schema.Types.Mixed, default: {} },
    targetTopics: { type: [{ topic: String, weight: Number }], default: [] },
    targetFormats: { type: [String], default: [] },
    discoveredCount: { type: Number, default: 0 },
    filteredCount: { type: Number, default: 0 },
    analyzedCount: { type: Number, default: 0 },
    completedAt: { type: Date },
    errorMessage: { type: String, default: "" },
  },
  { timestamps: true },
);

CollaborationAnalysisSchema.index({ creatorId: 1, createdAt: -1 });

export type CollaborationAnalysis = InferSchemaType<typeof CollaborationAnalysisSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const CollaborationAnalysisModel = model<CollaborationAnalysis>(
  "CollaborationAnalysis",
  CollaborationAnalysisSchema,
);
