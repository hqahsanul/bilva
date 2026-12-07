import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const CrmBrandSchema = new Schema(
  {
    pub_id: pubIdField("cbrd"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    /** brand = sponsorship brand, creator = collab partner from Collaboration Finder or manual creator entry */
    partnerType: { type: String, enum: ["brand", "creator"], default: "brand", index: true },
    companyName: { type: String, required: true, trim: true },
    website: { type: String, trim: true, default: "" },
    industry: { type: String, trim: true, default: "" },
    country: { type: String, trim: true, default: "" },
    contactPerson: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    linkedin: { type: String, trim: true, default: "" },
    logoUrl: { type: String, default: "" },
    notes: { type: String, default: "" },
    platform: { type: String, trim: true, default: "" },
    handle: { type: String, trim: true, default: "" },
    followers: { type: Number, default: 0 },
    source: { type: String, trim: true, default: "manual" },
  },
  { timestamps: true }
);

CrmBrandSchema.index({ creatorId: 1, companyName: 1 });
CrmBrandSchema.index({ creatorId: 1, partnerType: 1 });
CrmBrandSchema.index({ creatorId: 1, platform: 1, handle: 1, partnerType: 1 });

export type CrmBrand = InferSchemaType<typeof CrmBrandSchema> & { _id: Types.ObjectId; pub_id: string };
export const CrmBrandModel = model<CrmBrand>("CrmBrand", CrmBrandSchema);
