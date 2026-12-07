import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import {
  ACTION_STATUSES,
  ACTION_TYPES,
  GROWTH_STATUSES,
  INTENT_CATEGORIES,
  INTENT_LIFECYCLE,
} from "../audienceIntent/engine.js";
import { COMMENT_PRIORITIES } from "./content-comment.model.js";

const AudienceIntentSchema = new Schema(
  {
    pub_id: pubIdField("ain"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    slug: { type: String, required: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true },
    category: { type: String, enum: INTENT_CATEGORIES, required: true, index: true },
    topic: { type: String, default: "", trim: true, index: true },
    description: { type: String, default: "" },
    lifecycleStatus: { type: String, enum: INTENT_LIFECYCLE, default: "NEW", index: true },
    growthStatus: { type: String, enum: GROWTH_STATUSES, default: "STABLE" },
    confidence: { type: Number, default: 0, min: 0, max: 1 },
    signalCount: { type: Number, default: 0 },
    uniquePlatformUserCount: { type: Number, default: 0 },
    affectedPostsCount: { type: Number, default: 0 },
    growthRate: { type: Number, default: 0 },
    demandScore: { type: Number, default: 0, min: 0, max: 100, index: true },
    businessValueScore: { type: Number, default: 0, min: 0, max: 100 },
    priorityScore: { type: Number, default: 0, min: 0, max: 100, index: true },
    priorityLevel: { type: String, enum: COMMENT_PRIORITIES, default: "medium", index: true },
    scoreComponents: {
      demand: { type: Number, default: 0 },
      growth: { type: Number, default: 0 },
      businessValue: { type: Number, default: 0 },
      creatorRelevance: { type: Number, default: 0 },
      recency: { type: Number, default: 0 },
      confidence: { type: Number, default: 0 },
    },
    needTitle: { type: String, default: "" },
    needSummary: { type: String, default: "" },
    platformBreakdown: {
      type: [{ platform: String, count: Number }],
      default: [],
    },
    clusterIds: { type: [Schema.Types.ObjectId], default: [] },
    commentIds: { type: [Schema.Types.ObjectId], default: [] },
    representativeEvidence: { type: [String], default: [] },
    actions: {
      type: [
        {
          actionType: { type: String, enum: ACTION_TYPES, required: true },
          title: { type: String, required: true },
          description: { type: String, default: "" },
          priority: { type: String, enum: COMMENT_PRIORITIES, default: "medium" },
          status: { type: String, enum: ACTION_STATUSES, default: "open" },
        },
      ],
      default: [],
    },
    ideas: {
      type: [
        {
          title: { type: String, required: true },
          description: { type: String, default: "" },
          format: { type: String, default: "" },
          hook: { type: String, default: "" },
          platform: { type: String, default: "youtube" },
          ideaType: { type: String, default: "content" },
        },
      ],
      default: [],
    },
    ideasSource: { type: String, enum: ["heuristic", "openrouter", ""], default: "" },
    contentRecommendation: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      format: { type: String, default: "" },
      priority: { type: String, enum: COMMENT_PRIORITIES, default: "medium" },
    },
    faqOpportunity: {
      question: { type: String, default: "" },
      mentionCount: { type: Number, default: 0 },
      uniqueUsers: { type: Number, default: 0 },
      recommendedAction: { type: String, default: "" },
    },
    previousSignalCount: { type: Number, default: 0 },
    baselineSignalCount: { type: Number, default: 0 },
    baselineCapturedAt: { type: Date, default: null },
    resolutionSnapshot: {
      baselineSignalCount: { type: Number, default: 0 },
      measuredAt: { type: Date, default: null },
      currentSignalCount: { type: Number, default: 0 },
      requestReductionPct: { type: Number, default: 0 },
    },
    linkedContentGapId: { type: Schema.Types.ObjectId, ref: "ContentGap", default: null },
    linkedCrmDealId: { type: Schema.Types.ObjectId, ref: "CrmDeal", default: null },
    firstDetectedAt: { type: Date, default: Date.now },
    lastDetectedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

AudienceIntentSchema.index({ creatorId: 1, priorityScore: -1 });
AudienceIntentSchema.index({ creatorId: 1, category: 1, priorityScore: -1 });
AudienceIntentSchema.index({ creatorId: 1, slug: 1 }, { unique: true });

export type AudienceIntent = InferSchemaType<typeof AudienceIntentSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const AudienceIntentModel = model<AudienceIntent>("AudienceIntent", AudienceIntentSchema);
