import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILVA_INVOICE_STATUSES = ["Issued", "Void"] as const;

const BilvaInvoiceSchema = new Schema(
  {
    pub_id: pubIdField("inv"),
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    orderId: { type: String, required: true, unique: true, trim: true, index: true },
    customerName: { type: String, required: true, trim: true },
    taxableValue: { type: Number, required: true, min: 0 },
    gstAmount: { type: Number, required: true, min: 0 },
    cgst: { type: Number, required: true, min: 0 },
    sgst: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BILVA_INVOICE_STATUSES, required: true, default: "Issued" },
    issuedAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "bilwa_invoices" },
);

export type BilvaInvoice = InferSchemaType<typeof BilvaInvoiceSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaInvoiceModel = model<BilvaInvoice>("BilvaInvoice", BilvaInvoiceSchema);
