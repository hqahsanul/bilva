import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILVA_SUPPORT_TYPES = ["Order", "Delivery", "Documents", "Product", "Other"] as const;
export const BILVA_SUPPORT_STATUSES = ["Open", "In progress", "Resolved"] as const;

const BilvaSupportSchema = new Schema(
  {
    pub_id: pubIdField("tkt"),
    customerId: { type: Schema.Types.ObjectId, ref: "BilvaCustomer", required: true, index: true },
    orderId: { type: String, trim: true, default: "" },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    issueType: { type: String, enum: BILVA_SUPPORT_TYPES, required: true },
    message: { type: String, required: true, trim: true },
    status: { type: String, enum: BILVA_SUPPORT_STATUSES, required: true, default: "Open", index: true },
  },
  { timestamps: true, collection: "bilwa_support" },
);

export type BilvaSupport = InferSchemaType<typeof BilvaSupportSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaSupportModel = model<BilvaSupport>("BilvaSupport", BilvaSupportSchema);
