import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const CLIP_PLATFORMS = ["tiktok", "instagram", "youtube", "x", "other"] as const;
export const CLIP_PAY_MODELS = ["per_clip", "cpm"] as const;
export const CLIP_CAMPAIGN_STATUSES = ["draft", "live", "paused", "completed", "cancelled"] as const;
export const CLIP_ACCESS_MODES = ["open", "invited"] as const;

const ClipCampaignSchema = new Schema(
  {
    pub_id: pubIdField("clc"),
    hostType: { type: String, enum: ["brand", "creator"], required: true, index: true },
    hostUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', index: true, sparse: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', index: true, sparse: true },
    title: { type: String, required: true, trim: true },
    brief: { type: String, maxlength: 12000 },
    /** Link to source long-form / brand asset clippers should use. */
    sourceUrl: { type: String, trim: true },
    coverImageUrl: String,
    payModel: { type: String, enum: CLIP_PAY_MODELS, required: true },
    /** Fixed USD per approved clip, or USD per 1,000 views when payModel is cpm. */
    payRateUSD: { type: Number, required: true, min: 0 },
    budgetUSD: { type: Number, default: 0, min: 0 },
    spentUSD: { type: Number, default: 0, min: 0 },
    /** Default 1 — app enforces one submission per clipper; legacy docs may have higher values. */
    maxClipsPerClipper: { type: Number, default: 1, min: 1, max: 100 },
    /** open = any creator can submit; invited = only `invitedCreatorIds` */
    accessMode: { type: String, enum: CLIP_ACCESS_MODES, default: "open", index: true },
    invitedCreatorIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Creator' }], default: [] },
    allowedPlatforms: { type: [String], default: () => [...CLIP_PLATFORMS] },
    status: {
      type: String,
      enum: CLIP_CAMPAIGN_STATUSES,
      default: "draft",
      index: true,
    },
    verified: { type: Boolean, default: false },
    startsAt: Date,
    endsAt: Date,
    submissionCount: { type: Number, default: 0 },
    approvedCount: { type: Number, default: 0 },
  },
  { timestamps: true},
);

ClipCampaignSchema.index({ status: 1, createdAt: -1 });
ClipCampaignSchema.index({ title: "text", brief: "text" });

export type ClipCampaign = InferSchemaType<typeof ClipCampaignSchema> & { _id: Types.ObjectId; pub_id: string };
export const ClipCampaignModel = model<ClipCampaign>("ClipCampaign", ClipCampaignSchema);
