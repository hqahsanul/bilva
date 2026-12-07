import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const StoreAiInsightSchema = new Schema(
  {
    pub_id: pubIdField("sai"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    periodStart: { type: String, required: true },
    periodEnd: { type: String, required: true },
    summary: { type: String, required: true, maxlength: 1200 },
    insights: {
      type: [
        {
          _id: false,
          kind: { type: String, required: true },
          title: { type: String, required: true, maxlength: 160 },
          message: { type: String, required: true, maxlength: 600 },
          action: { type: String, maxlength: 240 },
          impact: { type: String, enum: ["low", "medium", "high"], default: "medium" },
        },
      ],
      default: [],
    },
    generatedAt: { type: Date, default: () => new Date(), index: true },
    source: { type: String, enum: ["heuristic", "openai", "openrouter"], default: "heuristic" },
  },
  { timestamps: true},
);

StoreAiInsightSchema.index({ storeId: 1, periodEnd: -1 });

export type StoreAiInsight = InferSchemaType<typeof StoreAiInsightSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreAiInsightModel = model<StoreAiInsight>("StoreAiInsight", StoreAiInsightSchema);
