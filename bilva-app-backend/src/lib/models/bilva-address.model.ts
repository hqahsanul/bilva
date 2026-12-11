import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const BilvaAddressSchema = new Schema(
  {
    pub_id: pubIdField("addr"),
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "BilvaCustomer",
      required: true,
      index: true,
    },
    label: { type: String, required: true, trim: true, maxlength: 40 },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    addressLine1: { type: String, required: true, trim: true, maxlength: 200 },
    addressLine2: { type: String, trim: true, maxlength: 200, default: "" },
    landmark: { type: String, trim: true, maxlength: 200, default: "" },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    state: { type: String, required: true, trim: true, maxlength: 80 },
    pin: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    phone: { type: String, trim: true, maxlength: 24, default: "" },
    email: { type: String, trim: true, lowercase: true, maxlength: 160, default: "" },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "bilwa_addresses" },
);

BilvaAddressSchema.index({ customerId: 1, updatedAt: -1 });

export type BilvaAddress = InferSchemaType<typeof BilvaAddressSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaAddressModel = model<BilvaAddress>("BilvaAddress", BilvaAddressSchema);
