import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const ShippingAddressSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    line1: { type: String, required: true, trim: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    region: { type: String, trim: true, maxlength: 80 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    country: { type: String, required: true, trim: true, maxlength: 80, default: "United States" },
    phone: { type: String, trim: true, maxlength: 40 },
  },
  { _id: false },
);

const ShopperAddressSchema = new Schema(
  {
    pub_id: pubIdField("sad"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, trim: true, maxlength: 40, default: "Home" },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    line1: { type: String, required: true, trim: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    region: { type: String, trim: true, maxlength: 80 },
    postalCode: { type: String, required: true, trim: true, maxlength: 20 },
    country: { type: String, required: true, trim: true, maxlength: 80, default: "United States" },
    phone: { type: String, trim: true, maxlength: 40 },
    isDefault: { type: Boolean, default: false, index: true },
  },
  { timestamps: true},
);

ShopperAddressSchema.index({ userId: 1, createdAt: -1 });

export type ShopperAddress = InferSchemaType<typeof ShopperAddressSchema> & { _id: Types.ObjectId; pub_id: string };
export type ShippingAddress = InferSchemaType<typeof ShippingAddressSchema>;
export const ShopperAddressModel = model<ShopperAddress>("ShopperAddress", ShopperAddressSchema);
