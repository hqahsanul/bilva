import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const CRM_DEAL_STAGES = [
  "lead",
  "contacted",
  "replied",
  "negotiation",
  "contract_signed",
  "content_pending",
  "submitted",
  "invoice_sent",
  "paid",
  "lost",
] as const;

export type CrmDealStage = (typeof CRM_DEAL_STAGES)[number];

const CrmDealSchema = new Schema(
  {
    pub_id: pubIdField("cdl"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: "CrmBrand", required: true, index: true },
    contactId: { type: Schema.Types.ObjectId, ref: "CrmContact", default: null },
    title: { type: String, required: true, trim: true },
    stage: {
      type: String,
      enum: CRM_DEAL_STAGES,
      default: "lead",
      index: true,
    },
    estimatedValue: { type: Number, default: 0 },
    currency: { type: String, default: "USD", uppercase: true },
    probability: { type: Number, default: 50 },
    deliverables: { type: [String], default: [] },
    dueDate: { type: Date, default: null },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

CrmDealSchema.index({ creatorId: 1, stage: 1 });

export type CrmDeal = InferSchemaType<typeof CrmDealSchema> & { _id: Types.ObjectId; pub_id: string };
export const CrmDealModel = model<CrmDeal>("CrmDeal", CrmDealSchema);
