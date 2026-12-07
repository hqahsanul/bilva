import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const MENTION_SOURCES = [
  "reddit",
  "youtube",
  "news",
  "wikipedia",
  "web",
  "x",
  "tiktok",
  "instagram",
  "provider",
] as const;

const TopMentionSchema = new Schema(
  {
    id: { type: String, required: true },
    source: { type: String, enum: MENTION_SOURCES, required: true },
    sourceLabel: { type: String },
    url: { type: String },
    author: { type: String },
    title: { type: String },
    text: { type: String, maxlength: 1000 },
    publishedAt: { type: String },
    estimatedReach: { type: Number, default: 0 },
    sentimentLabel: { type: String, enum: ["positive", "neutral", "negative"], default: "neutral" },
    sentimentScore: { type: Number, default: 0 },
  },
  { _id: false },
);

const DayPointSchema = new Schema(
  { date: { type: String, required: true }, count: { type: Number, default: 0 }, reach: { type: Number, default: 0 } },
  { _id: false },
);

const SentimentDaySchema = new Schema(
  {
    date: { type: String, required: true },
    positive: { type: Number, default: 0 },
    neutral: { type: Number, default: 0 },
    negative: { type: Number, default: 0 },
  },
  { _id: false },
);

const NamedCountSchema = new Schema(
  {
    name: { type: String, required: true },
    count: { type: Number, default: 0 },
    reach: { type: Number, default: 0 },
    pct: { type: Number, default: 0 },
  },
  { _id: false },
);

const WordSchema = new Schema(
  { term: { type: String, required: true }, weight: { type: Number, default: 1 } },
  { _id: false },
);

const CategoryCountSchema = new Schema(
  {
    category: { type: String, required: true },
    count: { type: Number, default: 0 },
    reach: { type: Number, default: 0 },
    pct: { type: Number, default: 0 },
  },
  { _id: false },
);

const SentimentByCategorySchema = new Schema(
  {
    category: { type: String, required: true },
    positive: { type: Number, default: 0 },
    neutral: { type: Number, default: 0 },
    negative: { type: Number, default: 0 },
  },
  { _id: false },
);

const ActiveSiteSchema = new Schema(
  {
    domain: { type: String, required: true },
    url: { type: String },
    count: { type: Number, default: 0 },
    reach: { type: Number, default: 0 },
  },
  { _id: false },
);

const EmotionShareSchema = new Schema(
  { emotion: { type: String, required: true }, pct: { type: Number, default: 0 } },
  { _id: false },
);

/** Capped raw mention kept so source/sentiment/influence filters can re-aggregate without re-scanning. */
const StoredMentionSchema = new Schema(
  {
    id: { type: String, required: true },
    source: { type: String, enum: MENTION_SOURCES, required: true },
    sourceLabel: { type: String },
    url: { type: String },
    author: { type: String },
    authorFollowers: { type: Number, default: 0 },
    title: { type: String },
    text: { type: String, maxlength: 600 },
    publishedAt: { type: String },
    estimatedReach: { type: Number, default: 0 },
    hashtags: { type: [String], default: [] },
    sentimentLabel: { type: String, enum: ["positive", "neutral", "negative"], default: "neutral" },
    sentimentScore: { type: Number, default: 0 },
    influence: { type: Number, default: 0 },
    metrics: {
      likes: { type: Number, default: 0 },
      comments: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
      views: { type: Number, default: 0 },
      upvotes: { type: Number, default: 0 },
    },
  },
  { _id: false },
);

const SpikeSchema = new Schema(
  {
    date: { type: String, required: true },
    magnitude: { type: Number, default: 0 },
    note: { type: String },
  },
  { _id: false },
);

/** Cached Brand24-style social-listening snapshot for a brand + query. */
const SocialListeningSnapshotSchema = new Schema(
  {
    pub_id: pubIdField("sls"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    trackId: { type: String, required: true, index: true },
    query: { type: String, required: true },
    keywords: { type: [String], default: [] },
    competitors: { type: [String], default: [] },
    periodStart: { type: String, required: true },
    periodEnd: { type: String, required: true },
    /** Connectors that actually contributed (id + label + whether live or dummy). */
    sourcesUsed: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            label: { type: String },
            live: { type: Boolean, default: false },
            count: { type: Number, default: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    totals: {
      mentions: { type: Number, default: 0 },
      reach: { type: Number, default: 0 },
      authors: { type: Number, default: 0 },
      positivePct: { type: Number, default: 0 },
    },
    overview: {
      totalMentions: { type: Number, default: 0 },
      totalReach: { type: Number, default: 0 },
      positiveMentions: { type: Number, default: 0 },
      negativeMentions: { type: Number, default: 0 },
      neutralMentions: { type: Number, default: 0 },
      averagePresenceScore: { type: Number, default: 0 },
      ave: { type: Number, default: 0 },
      socialReach: { type: Number, default: 0 },
      nonSocialReach: { type: Number, default: 0 },
      ugc: { type: Number, default: 0 },
      socialMentions: { type: Number, default: 0 },
      nonSocialMentions: { type: Number, default: 0 },
      reactions: { type: Number, default: 0 },
      comments: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
      totalInteractions: { type: Number, default: 0 },
    },
    deltas: {
      mentions: { type: Number, default: 0 },
      reach: { type: Number, default: 0 },
      ave: { type: Number, default: 0 },
      interactions: { type: Number, default: 0 },
    },
    sentimentScore: { type: Number, default: 50 },
    sentimentLabel: { type: String, enum: ["positive", "neutral", "mixed", "cautious"], default: "neutral" },
    volumeTimeline: { type: [DayPointSchema], default: [] },
    sentimentTimeline: { type: [SentimentDaySchema], default: [] },
    sentimentBreakdown: {
      positive: { type: Number, default: 0 },
      neutral: { type: Number, default: 0 },
      negative: { type: Number, default: 0 },
    },
    sourceBreakdown: { type: [NamedCountSchema], default: [] },
    mentionsByCategory: { type: [CategoryCountSchema], default: [] },
    sentimentByCategory: { type: [SentimentByCategorySchema], default: [] },
    activeSites: { type: [ActiveSiteSchema], default: [] },
    hotHours: {
      mentions: { type: [[Number]], default: [] },
      reach: { type: [[Number]], default: [] },
      interactions: { type: [[Number]], default: [] },
      best: {
        day: { type: Number },
        hour: { type: Number },
        metric: { type: String },
        value: { type: Number },
      },
    },
    emotionsShare: { type: [EmotionShareSchema], default: [] },
    shareOfVoice: { type: [NamedCountSchema], default: [] },
    topMentions: { type: [TopMentionSchema], default: [] },
    topAuthors: { type: [NamedCountSchema], default: [] },
    hashtags: { type: [NamedCountSchema], default: [] },
    wordCloud: { type: [WordSchema], default: [] },
    spikes: { type: [SpikeSchema], default: [] },
    /** Capped raw mentions for interactive re-filtering. */
    mentions: { type: [StoredMentionSchema], default: [] },
    appliedFilters: {
      sources: { type: [String], default: [] },
      sentiment: { type: [String], default: [] },
      minInfluence: { type: Number, default: 0 },
    },
    summary: { type: String, maxlength: 4000 },
    suggestions: { type: [String], default: [] },
    keyTopics: { type: [String], default: [] },
    source: { type: String, enum: ["heuristic", "openrouter"], default: "heuristic" },
    generatedAt: { type: Date, default: () => new Date(), index: true },
    expiresAt: { type: Date },
  },
  { timestamps: true},
);

SocialListeningSnapshotSchema.index({ brandId: 1, trackId: 1, generatedAt: -1 });

export type SocialListeningSnapshot = InferSchemaType<typeof SocialListeningSnapshotSchema> & { _id: Types.ObjectId; pub_id: string };
export const SocialListeningSnapshotModel = model<SocialListeningSnapshot>(
  "SocialListeningSnapshot",
  SocialListeningSnapshotSchema,
);
