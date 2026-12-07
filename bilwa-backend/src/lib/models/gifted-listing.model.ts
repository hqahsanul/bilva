import { Schema, model, type InferSchemaType, Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const GIFTED_CATEGORIES = [
  "food_dining",
  "cafe_bakery",
  "bar_nightlife",
  "retail_store",
  "salon_spa",
  "fitness_wellness",
  "experience_event",
  "hotel_stay",
  "service_appointment",
  "other",
] as const;

export type GiftedCategory = (typeof GIFTED_CATEGORIES)[number];

const GiftedCriteriaSchema = new Schema(
  {
    minFollowersIG: { type: Number, default: 0, min: 0 },
    minFollowersTT: { type: Number, default: 0, min: 0 },
    minFollowersYT: { type: Number, default: 0, min: 0 },
    countries: { type: [String], default: [] },
    states: { type: [String], default: [] },
    cities: { type: [String], default: [] },
    niches: { type: [String], default: [] },
    verifiedOnly: { type: Boolean, default: false },
    minEngagementPct: { type: Number, min: 0, max: 100 },
    language: { type: String, maxlength: 32 },
  },
  { _id: false },
);

const GiftedAvailabilitySchema = new Schema(
  {
    days: { type: [Number], default: [] },
    startTime: { type: String, maxlength: 8 },
    endTime: { type: String, maxlength: 8 },
    bays: { type: Number, min: 0 },
    note: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const GiftedListingSchema = new Schema(
  {
    pub_id: pubIdField("gft"),
    brandId: { type: Schema.Types.ObjectId, ref: "Brand", required: true, index: true },
    businessName: { type: String, required: true, trim: true, maxlength: 200 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, maxlength: 5000 },
    category: { type: String, enum: GIFTED_CATEGORIES, required: true, index: true },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    city: { type: String, required: true, trim: true, maxlength: 120, index: true },
    state: { type: String, trim: true, maxlength: 120 },
    country: { type: String, required: true, trim: true, maxlength: 8, index: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    parkingInfo: { type: String, maxlength: 1000 },
    keyFacts: { type: [String], default: [] },
    talkingPoints: { type: [String], default: [] },
    availability: { type: GiftedAvailabilitySchema },
    offerValueUSD: { type: Number, required: true, min: 0 },
    acceptanceCap: { type: Number, required: true, min: 1, default: 5 },
    expiresAt: { type: Date, required: true, index: true },
    reviewDueDays: { type: Number, required: true, min: 1, default: 21 },
    featured: { type: Boolean, default: false, index: true },
    featuredUntil: Date,
    verifiedOnly: { type: Boolean, default: false },
    premiumTier: { type: Boolean, default: false },
    criteria: { type: GiftedCriteriaSchema, default: () => ({}) },
    amountPaidUSD: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["live", "expired", "filled", "closed"],
      default: "live",
      index: true,
    },
    views: { type: Number, default: 0, min: 0 },
    imageUrl: { type: String, maxlength: 2000 },
  },
  { timestamps: true },
);

GiftedListingSchema.index({ status: 1, expiresAt: 1 });
GiftedListingSchema.index({ lat: 1, lng: 1 });

export type GiftedListing = InferSchemaType<typeof GiftedListingSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};

export const GiftedListingModel = model<GiftedListing>("GiftedListing", GiftedListingSchema);
