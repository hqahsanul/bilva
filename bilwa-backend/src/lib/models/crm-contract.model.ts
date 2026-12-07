import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const CrmContractSchema = new Schema(
  {
    pub_id: pubIdField("cctr"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dealId: { type: Schema.Types.ObjectId, ref: "CrmDeal", required: true, index: true },
    fileUrl: { type: String, required: true },
    signedAt: { type: Date, default: Date.now },
    expiryDate: { type: Date, default: null },
    rights: { type: String, default: "Full Digital Rights" },
    exclusivity: { type: String, default: "30 Days Non-Compete" },
    revisionCount: { type: Number, default: 2 },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

CrmContractSchema.index({ creatorId: 1, dealId: 1 });

export type CrmContract = InferSchemaType<typeof CrmContractSchema> & { _id: Types.ObjectId; pub_id: string };
export const CrmContractModel = model<CrmContract>("CrmContract", CrmContractSchema);
