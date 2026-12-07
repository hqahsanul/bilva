import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const PromoCodeSchema = new Schema(
  {
    pub_id: pubIdField("prm"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    discountType: { type: String, enum: ["percentage", "fixed"], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    maxUses: { type: Number, min: 1 },
    usesCount: { type: Number, default: 0, min: 0 },
    validFrom: Date,
    validUntil: Date,
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

PromoCodeSchema.index({ eventId: 1, code: 1 }, { unique: true });

export type PromoCode = InferSchemaType<typeof PromoCodeSchema> & { _id: Types.ObjectId; pub_id: string };
export const PromoCodeModel = model<PromoCode>("PromoCode", PromoCodeSchema);
