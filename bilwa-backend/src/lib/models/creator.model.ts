import { Schema, model, type InferSchemaType } from "mongoose";
import { attachMediaKeyPreSave } from "../storage/mediaKey.js";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const SOCIAL_PLATFORMS = [
  "instagram",
  "tiktok",
  "youtube",
  "x",
  "twitch",
  "facebook",
  "linkedin",
  "website",
] as const;
export type SocialPlatformId = (typeof SOCIAL_PLATFORMS)[number];

const TrustFactorSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    contribution: { type: Number, required: true },
    summary: { type: String, required: true },
    explanation: { type: String, required: true },
  },
  { _id: false },
);

const SocialAccountSchema = new Schema(
  {
    id: { type: String, default: () => newId("acc") },
    platform: { type: String, enum: SOCIAL_PLATFORMS, required: true },
    handle: { type: String, required: true, trim: true, lowercase: true },
    url: { type: String },
    profilePictureUrl: { type: String },
    followers: { type: Number, default: 0 },
    engagementRate: { type: Number, default: 0 },
    avgViews: { type: Number, default: 0 },
    avgLikes: { type: Number, default: 0 },
    growth: { type: Number, default: 0 },
    verified: { type: Boolean, default: false },
    connectedAt: { type: Date, default: () => new Date() },
    lastSyncedAt: { type: Date, default: () => new Date() },
    /** 0–100 transparent authenticity / signal quality score (see `trustFactors`). */
    trustScore: { type: Number, default: 0 },
    trustComputedAt: { type: Date },
    trustDataSource: { type: String, enum: ["heuristic", "provider"], default: "heuristic" },
    trustFactors: { type: [TrustFactorSchema], default: [] },
    trustSignals: {
      viewsFollowersRatio: { type: Number, default: 0 },
      engagementStabilityIndex: { type: Number, default: null },
      /** Content-quality ER: accounts_engaged / reach × 100 (Instagram managed insights). */
      engagementRateByReach: { type: Number, default: null },
    },
    /** Last external sync metadata (e.g. dummy or real analytics vendor). */
    trustSyncMeta: {
      provider: { type: String },
      postSampleSize: { type: Number },
      syncedAt: { type: Date },
    },
    /** Meta long-lived user access token (~60 days). Used for Graph API calls. */
    metaUserAccessToken: { type: String },
    /** Page access token (never expires when derived from long-lived user token). */
    metaPageAccessToken: { type: String },
    /** Facebook Page ID linked to this account. */
    metaPageId: { type: String },
    /** Instagram Business Account ID (from Page's `instagram_business_account`). */
    instagramBusinessAccountId: { type: String },
    /** When the long-lived user token expires. */
    tokenExpiresAt: { type: Date },
    /** Set true when token has expired and user needs to re-connect. */
    needsReconnect: { type: Boolean, default: false },
  },
  { _id: false },
);

const CreatorSchema = new Schema(
  {
    pub_id: pubIdField("cre"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    handle: { type: String, required: true, trim: true, lowercase: true },
    /** S3 object key (`usr_…/fil_…/file.ext`) — not a public URL. */
    img: String,
    bio: String,
    city: String,
    country: String,
    category: String,
    niche: String,
    tags: { type: [String], default: [] },
    rating: { type: Number, default: 0, index: true },
    reviewCount: { type: Number, default: 0 },
    followers: { type: Number, default: 0, index: true },
    engagement: { type: Number, default: 0 },
    rateUSD: { type: Number, default: 0, index: true },
    platforms: { type: [String], default: [] },
    verified: { type: Boolean, default: false, index: true },
    verificationStatus: {
      type: String,
      enum: ["none", "pending", "approved", "rejected"],
      default: "none",
      index: true,
    },
    verificationRequestedAt: Date,
    verificationReviewedAt: Date,
    verificationReviewNote: { type: String, maxlength: 2000 },
    social: {
      instagram: String,
      tiktok: String,
      youtube: String,
    },
    accounts: { type: [SocialAccountSchema], default: [] },
    kit: {
      primaryFormat: String,
      turnaround: String,
      audience: String,
      languages: { type: [String], default: [] },
    },
    stats: {
      totalAudience: { type: Number, default: 0 },
      avgEngagement: { type: Number, default: 0 },
      completedBriefs: { type: Number, default: 0 },
      startingRateUSD: { type: Number, default: 0 },
    },
    clipStats: {
      submissions: { type: Number, default: 0 },
      approved: { type: Number, default: 0 },
      totalEarnedUSD: { type: Number, default: 0 },
      totalViews: { type: Number, default: 0 },
    },
  },
  { timestamps: true},
);

CreatorSchema.index({ handle: 1 }, { unique: true });
CreatorSchema.index({ "accounts.platform": 1, "accounts.handle": 1 }, { unique: true, sparse: true });
CreatorSchema.index({ "accounts.instagramBusinessAccountId": 1 }, { sparse: true });
CreatorSchema.index({ "accounts.metaPageId": 1 }, { sparse: true });
CreatorSchema.index({ category: 1, country: 1, city: 1 });
CreatorSchema.index({ followers: -1 });
CreatorSchema.index({ rating: -1 });
CreatorSchema.index({ name: "text", handle: "text", niche: "text", tags: "text" });
attachMediaKeyPreSave(CreatorSchema, ["img"]);

export type Creator = InferSchemaType<typeof CreatorSchema> & { _id: Types.ObjectId; pub_id: string };
export const CreatorModel = model<Creator>("Creator", CreatorSchema);
