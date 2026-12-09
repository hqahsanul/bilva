import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILWA_ENQUIRY_STATUSES = ["New", "In progress", "Closed"] as const;

const BilwaEnquirySchema = new Schema(
  {
    pub_id: pubIdField("enq"),
    companyName: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: BILWA_ENQUIRY_STATUSES,
      required: true,
      default: "New",
      index: true,
    },
  },
  { timestamps: true, collection: "bilwa_enquiries" },
);

export type BilwaEnquiry = InferSchemaType<typeof BilwaEnquirySchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilwaEnquiryModel = model<BilwaEnquiry>("BilwaEnquiry", BilwaEnquirySchema);
