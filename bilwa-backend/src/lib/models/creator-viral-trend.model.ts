import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const TREND_PLATFORMS = [
  "tiktok",
  "instagram",
  "youtube",
  "x",
  "reddit",
  "threads",
  "google",
  "multi",
] as const;

export const TREND_KINDS = [
  "topic",
  "audio",
  "hashtag",
  "format",
  "challenge",
  "conversation",
  "search",
] as const;

export const TREND_LIFECYCLES = ["emerging", "rising", "peak", "declining"] as const;
export const TREND_MOMENTUMS = ["rising", "exploding", "peaking", "cooling"] as const;

const ScoreBreakdownSchema = new Schema(
  {
    growthRate: { type: Number, default: 0 },
    engagementRate: { type: Number, default: 0 },
    searchVolumeGrowth: { type: Number, default: 0 },
    crossPlatformMentions: { type: Number, default: 0 },
    novelty: { type: Number, default: 0 },
  },
  { _id: false },
);

const PlatformShareSchema = new Schema(
  {
    platform: { type: String, enum: TREND_PLATFORMS, required: true },
    sharePct: { type: Number, default: 0 },
  },
  { _id: false },
);

/** A single scored, lifecycle-classified trend opportunity. */
const TrendItemSchema = new Schema(
  {
    id: { type: String, default: () => newId("trd") },
    name: { type: String, required: true, maxlength: 160 },
    platform: { type: String, enum: TREND_PLATFORMS, required: true },
    kind: { type: String, enum: TREND_KINDS, required: true },
    headline: { type: String, required: true, maxlength: 280 },
    region: { type: String, maxlength: 80 },
    lifecycle: { type: String, enum: TREND_LIFECYCLES, default: "rising" },
    momentum: { type: String, enum: TREND_MOMENTUMS, default: "rising" },
    /** 0–100 composite trend score (see scoreBreakdown). */
    score: { type: Number, default: 0 },
    scoreBreakdown: { type: ScoreBreakdownSchema, default: () => ({}) },
    /** 0–100 predicted near-term velocity. */
    velocity: { type: Number, default: 0 },
    predictedLifespanDays: { type: Number, default: 0 },
    competition: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    /** 0–100 fit with this owner's niche/voice. */
    creatorFit: { type: Number, default: 0 },
    /** 0–100 match with this owner's target audience. */
    audienceMatch: { type: Number, default: 0 },
    growthPct: { type: Number },
    platformDistribution: { type: [PlatformShareSchema], default: [] },
    hashtags: { type: [String], default: [] },
    sounds: { type: [String], default: [] },
    /** Concrete, actionable opportunity sentence. */
    opportunity: { type: String, maxlength: 600 },
    actionTip: { type: String, maxlength: 320 },
    impact: { type: String, enum: ["low", "medium", "high"], default: "medium" },
  },
  { _id: false },
);

const RadarPreferencesSchema = new Schema(
  {
    niche: { type: String, maxlength: 120 },
    audience: { type: String, maxlength: 120 },
    country: { type: String, maxlength: 80 },
    platform: { type: String, maxlength: 40 },
    goal: { type: String, maxlength: 80 },
  },
  { _id: false },
);

/** Hourly viral trend radar snapshot for a creator or brand. */
const CreatorViralTrendSchema = new Schema(
  {
    pub_id: pubIdField("cvt"),
    ownerKind: { type: String, enum: ["creator", "brand"], required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    /** Back-compat: populated for creator-owned radars. */
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    periodStart: { type: String, required: true },
    periodEnd: { type: String, required: true },
    summary: { type: String, required: true, maxlength: 1200 },
    scanNote: { type: String, maxlength: 600 },
    regionsWatched: { type: [String], default: [] },
    preferences: { type: RadarPreferencesSchema, default: () => ({}) },
    trends: { type: [TrendItemSchema], default: [] },
    generatedAt: { type: Date, default: () => new Date(), index: true },
    source: { type: String, enum: ["heuristic", "openrouter"], default: "heuristic" },
  },
  { timestamps: true},
);

CreatorViralTrendSchema.index({ ownerKind: 1, ownerId: 1, generatedAt: -1 });

export type CreatorViralTrend = InferSchemaType<typeof CreatorViralTrendSchema> & { _id: Types.ObjectId; pub_id: string };
export const CreatorViralTrendModel = model<CreatorViralTrend>("CreatorViralTrend", CreatorViralTrendSchema);
