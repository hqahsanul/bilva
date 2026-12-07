import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const AffiliateLinkSchema = new Schema(
  {
    pub_id: pubIdField("afl"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    partnershipId: { type: Schema.Types.ObjectId, ref: 'BrandPartnership', index: true },
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', index: true },
    code: { type: String, required: true, unique: true, index: true },
    landingPath: { type: String, default: "/", maxlength: 500 },
    commissionCents: { type: Number, min: 0, default: 0 },
    clickCount: { type: Number, default: 0 },
    conversionCount: { type: Number, default: 0 },
    totalCommissionCents: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true},
);

export type AffiliateLink = InferSchemaType<typeof AffiliateLinkSchema> & { _id: Types.ObjectId; pub_id: string };
export const AffiliateLinkModel = model<AffiliateLink>("AffiliateLink", AffiliateLinkSchema);

const AffiliateAttributionSchema = new Schema(
  {
    _id: { type: String, default: () => newId("afa") },
    linkId: { type: String, required: true, index: true },
    eventType: { type: String, enum: ["click", "conversion"], required: true, index: true },
    amountCents: { type: Number, min: 0 },
    meta: Schema.Types.Mixed,
  },
  { timestamps: true},
);

AffiliateAttributionSchema.index({ linkId: 1, createdAt: -1 });

export type AffiliateAttribution = InferSchemaType<typeof AffiliateAttributionSchema> & { _id: Types.ObjectId; pub_id: string };
export const AffiliateAttributionModel = model<AffiliateAttribution>(
  "AffiliateAttribution",
  AffiliateAttributionSchema,
);
