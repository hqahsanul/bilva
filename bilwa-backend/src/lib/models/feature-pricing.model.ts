import { Schema, model, type InferSchemaType } from "mongoose";

const FeaturePricingSchema = new Schema(
  {
    featureKey: { type: String, required: true, unique: true }, // e.g. "linkme", "social-listening", "events"
    name: { type: String, required: true },
    description: { type: String, required: true },
    monthlyUSD: { type: Number, required: true },
    trialDays: { type: Number, default: 0 },
    features: { type: [String], default: [] }, // e.g. ["Unlimited links", "Custom domain"]
    popular: { type: Boolean, default: false }, // Highlight option
    ctaText: { type: String, default: "Get Started" },
  },
  { timestamps: true }
);

export type FeaturePricing = InferSchemaType<typeof FeaturePricingSchema> & { _id: import("mongoose").Types.ObjectId };
export const FeaturePricingModel = model<FeaturePricing>("FeaturePricing", FeaturePricingSchema);
