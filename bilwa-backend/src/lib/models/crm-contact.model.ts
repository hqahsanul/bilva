import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const CrmContactSchema = new Schema(
  {
    pub_id: pubIdField("cct"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: "CrmBrand", required: true, index: true },
    name: { type: String, required: true, trim: true },
    designation: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    linkedin: { type: String, trim: true, default: "" },
    preferredPlatform: { type: String, trim: true, default: "Email" },
  },
  { timestamps: true }
);

CrmContactSchema.index({ creatorId: 1, brandId: 1 });

export type CrmContact = InferSchemaType<typeof CrmContactSchema> & { _id: Types.ObjectId; pub_id: string };
export const CrmContactModel = model<CrmContact>("CrmContact", CrmContactSchema);
