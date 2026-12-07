import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const CreatorAudienceInsightSchema = new Schema(
  {
    pub_id: pubIdField("cai"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    profileType: { type: String, enum: ["creator", "brand"], required: true, default: "creator" },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', index: true, sparse: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', index: true, sparse: true },
    summary: { type: String, required: true, maxlength: 1600 },
    demographics: {
      gender: { type: String, maxlength: 160 },
      ageRange: { type: String, maxlength: 80 },
      topCountries: { type: [String], default: [] },
    },
    conversionCategories: { type: [String], default: [] },
    sponsorshipAngles: { type: [String], default: [] },
    cautions: { type: [String], default: [] },
    generatedAt: { type: Date, default: () => new Date(), index: true },
    source: { type: String, enum: ["heuristic", "openai"], default: "heuristic" },
  },
  { timestamps: true},
);

CreatorAudienceInsightSchema.index({ userId: 1, generatedAt: -1 });
CreatorAudienceInsightSchema.index({ creatorId: 1, generatedAt: -1 }, { sparse: true });

export type CreatorAudienceInsight = InferSchemaType<typeof CreatorAudienceInsightSchema> & { _id: Types.ObjectId; pub_id: string };
export const CreatorAudienceInsightModel = model<CreatorAudienceInsight>(
  "CreatorAudienceInsight",
  CreatorAudienceInsightSchema,
);
