import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILWA_CERTIFICATE_STATUSES = ["Pending", "Approved", "Rejected"] as const;

const BilwaCertificateSchema = new Schema(
  {
    pub_id: pubIdField("cert"),
    productId: { type: Schema.Types.ObjectId, ref: "BilwaProduct", index: true },
    sku: { type: String, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: BILWA_CERTIFICATE_STATUSES,
      required: true,
      default: "Pending",
      index: true,
    },
    notes: { type: String, trim: true },
    fileUrl: { type: String, trim: true },
  },
  { timestamps: true, collection: "bilwa_certificates" },
);

export type BilwaCertificate = InferSchemaType<typeof BilwaCertificateSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilwaCertificateModel = model<BilwaCertificate>(
  "BilwaCertificate",
  BilwaCertificateSchema,
);
