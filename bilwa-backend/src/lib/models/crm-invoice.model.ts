import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const CRM_INVOICE_STATUSES = ["pending", "paid", "overdue"] as const;
export type CrmInvoiceStatus = (typeof CRM_INVOICE_STATUSES)[number];

const CrmInvoiceSchema = new Schema(
  {
    pub_id: pubIdField("cinv"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dealId: { type: Schema.Types.ObjectId, ref: "CrmDeal", required: true, index: true },
    invoiceNumber: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, default: 0 },
    tax: { type: Number, default: 0 },
    currency: { type: String, default: "USD", uppercase: true },
    dueDate: { type: Date, required: true },
    paidDate: { type: Date, default: null },
    status: {
      type: String,
      enum: CRM_INVOICE_STATUSES,
      default: "pending",
      index: true,
    },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

CrmInvoiceSchema.index({ creatorId: 1, status: 1 });

export type CrmInvoice = InferSchemaType<typeof CrmInvoiceSchema> & { _id: Types.ObjectId; pub_id: string };
export const CrmInvoiceModel = model<CrmInvoice>("CrmInvoice", CrmInvoiceSchema);
