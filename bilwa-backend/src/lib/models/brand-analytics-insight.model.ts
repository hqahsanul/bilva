import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const SourceSchema = new Schema(
  {
    title: { type: String, required: true },
    url: { type: String, required: true },
  },
  { _id: false },
);

const BrandAnalyticsInsightSchema = new Schema(
  {
    pub_id: pubIdField("bai"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    query: { type: String, required: true },
    sentimentScore: { type: Number, min: 0, max: 100, required: true },
    sentimentLabel: {
      type: String,
      enum: ["positive", "neutral", "mixed", "cautious"],
      required: true,
    },
    summary: { type: String, required: true, maxlength: 8000 },
    suggestions: { type: [String], default: [] },
    sources: { type: [SourceSchema], default: [] },
    platformSignals: { type: [String], default: [] },
    generatedAt: { type: Date, default: () => new Date(), index: true },
    expiresAt: { type: Date, index: true },
  },
  { timestamps: true},
);

BrandAnalyticsInsightSchema.index({ brandId: 1, query: 1 }, { unique: true });

export type BrandAnalyticsInsight = InferSchemaType<typeof BrandAnalyticsInsightSchema> & { _id: Types.ObjectId; pub_id: string };
export const BrandAnalyticsInsightModel = model<BrandAnalyticsInsight>(
  "BrandAnalyticsInsight",
  BrandAnalyticsInsightSchema,
);
