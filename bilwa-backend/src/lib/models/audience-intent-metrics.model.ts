import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const AudienceIntentMetricsSchema = new Schema(
  {
    pub_id: pubIdField("aim"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    intentId: { type: Schema.Types.ObjectId, ref: "AudienceIntent", required: true, index: true },
    slug: { type: String, required: true, trim: true, index: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    signalCount: { type: Number, default: 0 },
    previousSignalCount: { type: Number, default: 0 },
    uniquePlatformUserCount: { type: Number, default: 0 },
    growthRate: { type: Number, default: 0 },
    demandScore: { type: Number, default: 0 },
    businessValueScore: { type: Number, default: 0 },
    priorityScore: { type: Number, default: 0 },
  },
  { timestamps: true },
);

AudienceIntentMetricsSchema.index({ creatorId: 1, slug: 1, periodEnd: -1 });
AudienceIntentMetricsSchema.index({ intentId: 1, periodEnd: -1 });

export type AudienceIntentMetrics = InferSchemaType<typeof AudienceIntentMetricsSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const AudienceIntentMetricsModel = model<AudienceIntentMetrics>(
  "AudienceIntentMetrics",
  AudienceIntentMetricsSchema,
);
