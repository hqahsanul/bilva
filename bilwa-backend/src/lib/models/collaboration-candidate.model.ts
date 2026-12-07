import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const MATCH_TYPES = [
  "SIMILAR",
  "COMPLEMENTARY",
  "AUDIENCE_ADJACENT",
  "FORMAT_COMPLEMENTARY",
  "NICHE_EXPANSION",
  "STRONG_MATCH",
] as const;

export const SHORTLIST_STATUSES = ["none", "saved", "dismissed"] as const;

const CollaborationCandidateSchema = new Schema(
  {
    pub_id: pubIdField("cfc"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    analysisId: { type: Schema.Types.ObjectId, ref: "CollaborationAnalysis", required: true, index: true },
    candidateKey: { type: String, required: true, index: true },
    platform: { type: String, enum: ["youtube", "tiktok", "instagram"], required: true, index: true },
    platformCreatorId: { type: String, required: true },
    username: { type: String, required: true },
    displayName: { type: String, required: true },
    bio: { type: String, default: "" },
    profileUrl: { type: String, default: "" },
    followers: { type: Number, default: 0, index: true },
    country: { type: String, default: null },
    language: { type: String, default: null },
    verified: { type: Boolean, default: false },
    niche: { type: String, default: null },
    topics: { type: [{ topic: String, weight: Number }], default: [] },
    formats: { type: [String], default: [] },
    engagementRate: { type: Number, default: 0 },
    matchType: { type: String, enum: MATCH_TYPES, required: true, index: true },
    compatibilityScore: { type: Number, required: true, min: 0, max: 100, index: true },
    topicScore: { type: Number, default: 0 },
    complementarityScore: { type: Number, default: 0 },
    audienceAffinityScore: { type: Number, default: 0 },
    engagementScore: { type: Number, default: 0 },
    sizeScore: { type: Number, default: 0 },
    formatScore: { type: Number, default: 0 },
    languageScore: { type: Number, default: 0 },
    geographyScore: { type: Number, default: 0 },
    confidence: { type: Number, default: 0 },
    whyReasons: { type: [String], default: [] },
    estimatedAudienceAffinityLabel: { type: String, default: "estimated" },
    ideas: {
      type: [
        {
          title: String,
          description: String,
          format: String,
          reason: String,
          roleA: String,
          roleB: String,
        },
      ],
      default: [],
    },
    rank: { type: Number, default: 0, index: true },
    shortlistStatus: { type: String, enum: SHORTLIST_STATUSES, default: "none", index: true },
    shortlistNotes: { type: String, default: "" },
    crmBrandId: { type: Schema.Types.ObjectId, ref: "CrmBrand", default: null },
  },
  { timestamps: true },
);

CollaborationCandidateSchema.index({ creatorId: 1, compatibilityScore: -1 });
CollaborationCandidateSchema.index({ creatorId: 1, analysisId: 1, rank: 1 });
CollaborationCandidateSchema.index({ creatorId: 1, shortlistStatus: 1 });

export type CollaborationCandidate = InferSchemaType<typeof CollaborationCandidateSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const CollaborationCandidateModel = model<CollaborationCandidate>(
  "CollaborationCandidate",
  CollaborationCandidateSchema,
);
