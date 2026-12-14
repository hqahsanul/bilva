import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILVA_ENQUIRY_STATUSES = ["New", "In progress", "Closed"] as const;

const BilvaEnquirySchema = new Schema(
  {
    pub_id: pubIdField("enq"),
    companyName: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    attachmentName: String,
    attachment: { type: Buffer, select: false },
    consentAt: Date,
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: BILVA_ENQUIRY_STATUSES,
      required: true,
      default: "New",
      index: true,
    },
  },
  { timestamps: true, collection: "bilwa_enquiries" },
);

export type BilvaEnquiry = InferSchemaType<typeof BilvaEnquirySchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaEnquiryModel = model<BilvaEnquiry>("BilvaEnquiry", BilvaEnquirySchema);
