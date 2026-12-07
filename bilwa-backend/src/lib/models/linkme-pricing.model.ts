import { Schema, model, type InferSchemaType } from "mongoose";

/** Per-country Linkme subscription price override (admin-managed later). */
const CountryPriceSchema = new Schema(
  {
    country: { type: String, required: true, trim: true, maxlength: 80 },
    /** ISO alpha-2/alpha-3 aliases that map to this row (e.g. IN, IND). */
    countryCodes: { type: [String], default: [] },
    monthlyUSD: { type: Number, required: true, min: 0 },
    /** Razorpay Plan id for this price tier */
    razorpayPlanId: { type: String, trim: true },
  },
  { _id: false },
);

const LinkmePricingSchema = new Schema(
  {
    pub_id: { type: String, required: true, unique: true, default: "default" },
    trialDays: { type: Number, default: 7, min: 0, max: 90 },
    defaultMonthlyUSD: { type: Number, default: 5, min: 0 },
    countryPrices: { type: [CountryPriceSchema], default: [] },
  },
  { timestamps: true },
);

export type LinkmePricing = InferSchemaType<typeof LinkmePricingSchema> & { _id: import("mongoose").Types.ObjectId; pub_id: string };
export const LinkmePricingModel = model<LinkmePricing>("LinkmePricing", LinkmePricingSchema);
