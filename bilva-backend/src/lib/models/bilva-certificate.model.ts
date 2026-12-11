import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILVA_CERTIFICATE_STATUSES = ["Pending", "Approved", "Rejected"] as const;

const BilvaCertificateSchema = new Schema(
  {
    pub_id: pubIdField("cert"),
    productId: { type: Schema.Types.ObjectId, ref: "BilvaProduct", index: true },
    sku: { type: String, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: BILVA_CERTIFICATE_STATUSES,
      required: true,
      default: "Pending",
      index: true,
    },
    notes: { type: String, trim: true },
    fileUrl: { type: String, trim: true },
  },
  { timestamps: true, collection: "bilwa_certificates" },
);

export type BilvaCertificate = InferSchemaType<typeof BilvaCertificateSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaCertificateModel = model<BilvaCertificate>(
  "BilvaCertificate",
  BilvaCertificateSchema,
);
