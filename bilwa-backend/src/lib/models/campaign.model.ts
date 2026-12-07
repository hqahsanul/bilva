import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const DeliverableSubSchema = new Schema(
  {
    id: { type: String, default: () => newId("del") },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator' },
    type: {
      type: String,
      enum: ["post", "reel", "story", "carousel", "ugc_video", "ugc_photo"],
      required: true,
    },
    /** All formats included in this submission (first matches `type` for legacy readers). */
    formats: { type: [String], default: undefined },
    status: { type: String, enum: ["pending", "submitted", "approved", "rejected"], default: "pending" },
    submittedAt: Date,
    reviewedAt: Date,
    notes: String,
    postUrl: { type: String, default: undefined },
    metrics: {
      likesCount: { type: Number, default: 0 },
      commentsCount: { type: Number, default: 0 },
      videoViewCount: { type: Number, default: undefined },
      displayUrl: { type: String, default: undefined },
      videoUrl: { type: String, default: undefined },
      mediaUrls: { type: [String], default: [] },
      fetchedAt: { type: Date, default: undefined },
      source: { type: String, default: undefined },
    },
    fileIds: { type: [{ type: Schema.Types.ObjectId, ref: 'File' }], default: [] },
    fileUrls: { type: [String], default: [] },
    ugcLicense: {
      perpetual: { type: Boolean, default: false },
      exclusivityDays: { type: Number, min: 0 },
      territories: { type: [String], default: [] },
    },
    payment: {
      mode: { type: String, enum: ["escrow", "direct"], default: undefined },
      /** Gross slot amount before platform fee. */
      grossUSD: { type: Number, default: undefined },
      platformFeeUSD: { type: Number, default: undefined },
      amountUSD: { type: Number, default: undefined },
      brandMarkedPaidAt: { type: Date, default: undefined },
      creatorMarkedPaidAt: { type: Date, default: undefined },
      paidAt: { type: Date, default: undefined },
    },
  },
  { timestamps: true },
);

const TimelineEventSubSchema = new Schema(
  {
    id: { type: String, default: () => newId("evt") },
    ts: { type: Date, default: () => new Date() },
    label: { type: String, required: true },
    type: { type: String, enum: ["system", "hire", "delivery", "payment", "review"], default: "system" },
    actorId: String,
    meta: Schema.Types.Mixed,
  },
  { _id: false },
);

const CampaignSchema = new Schema(
  {
    pub_id: pubIdField("cmp"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    agencyId: { type: Schema.Types.ObjectId, ref: 'Agency', index: true, sparse: true },
    /** Snapshot of agency commission % applied to payouts on this campaign. */
    commissionPercent: { type: Number, min: 0, max: 100, default: 0 },
    platformFeesCollectedUSD: { type: Number, default: 0 },
    partnershipId: { type: Schema.Types.ObjectId, ref: 'BrandPartnership', index: true },
    collaborationType: {
      type: String,
      enum: ["one_off", "partnership", "ugc", "ambassador"],
      default: "one_off",
      index: true,
    },
    ugcRights: {
      type: String,
      enum: ["organic_only", "paid_ads", "full_buyout"],
    },
    name: { type: String, required: true, trim: true },
    brief: String,
    category: { type: String, index: true },
    deliverableTypes: { type: [String], default: [] },
    budgetUSD: { type: Number, default: 0 },
    spentUSD: { type: Number, default: 0 },
    slots: { type: Number, default: 1 },
    hiredCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["draft", "live", "in-progress", "completed", "cancelled"],
      default: "draft",
      index: true,
    },
    isPublic: { type: Boolean, default: true, index: true },
    payModel: {
      type: String,
      enum: ["fixed", "cpm"],
      default: "fixed",
    },
    cpmRateUSD: { type: Number, default: undefined },
    minViews: { type: Number, default: undefined },
    maxEarningUSD: { type: Number, default: undefined },
    platform: {
      type: String,
      enum: ["Instagram", "YouTube", "TikTok", "All Platforms"],
      default: "Instagram",
    },
    tags: { type: [String], default: [] },
    startsAt: Date,
    deadline: Date,
    rating: {
      score: { type: Number, default: 0 },
      reviewCount: { type: Number, default: 0 },
    },
    reach: { type: Number, default: 0 },
    engagement: { type: Number, default: 0 },
    deliverables: { type: [DeliverableSubSchema], default: [] },
    timeline: { type: [TimelineEventSubSchema], default: [] },
  },
  { timestamps: true },
);

CampaignSchema.index({ brandId: 1, status: 1, createdAt: -1 });
CampaignSchema.index({ isPublic: 1, status: 1, createdAt: -1 });
CampaignSchema.index({ status: 1, deadline: 1 });
CampaignSchema.index({ name: "text", brief: "text" });

export type Campaign = InferSchemaType<typeof CampaignSchema> & { _id: Types.ObjectId; pub_id: string };
export const CampaignModel = model<Campaign>("Campaign", CampaignSchema);
