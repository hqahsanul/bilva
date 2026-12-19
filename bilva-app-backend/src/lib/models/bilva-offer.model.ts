import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILVA_OFFER_TYPES = ["percent", "amount"] as const;

const BilvaOfferSchema = new Schema(
  {
    pub_id: pubIdField("ofr"),
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    detail: { type: String, trim: true, default: "" },
    discountType: { type: String, enum: BILVA_OFFER_TYPES, required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minSubtotal: { type: Number, required: true, min: 0, default: 0 },
    active: { type: Boolean, required: true, default: true, index: true },
    startsAt: { type: Date },
    endsAt: { type: Date },
  },
  { timestamps: true, collection: "bilwa_offers" },
);

export type BilvaOffer = InferSchemaType<typeof BilvaOfferSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaOfferModel = model<BilvaOffer>("BilvaOffer", BilvaOfferSchema);
