import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const AmbassadorTierSchema = new Schema(
  {
    id: { type: String, default: () => newId("amt") },
    name: { type: String, required: true, maxlength: 80 },
    order: { type: Number, default: 0 },
    requirementLabel: { type: String, maxlength: 500 },
    perkLabel: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const AmbassadorProgramSchema = new Schema(
  {
    pub_id: pubIdField("abp"),
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    partnershipId: { type: Schema.Types.ObjectId, ref: 'BrandPartnership', index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, maxlength: 5000, default: "" },
    status: { type: String, enum: ["draft", "active", "archived"], default: "draft", index: true },
    tiers: { type: [AmbassadorTierSchema], default: [] },
  },
  { timestamps: true},
);

AmbassadorProgramSchema.index({ brandId: 1, status: 1 });

export type AmbassadorProgram = InferSchemaType<typeof AmbassadorProgramSchema> & { _id: Types.ObjectId; pub_id: string };
export const AmbassadorProgramModel = model<AmbassadorProgram>("AmbassadorProgram", AmbassadorProgramSchema);

const AmbassadorEnrollmentSchema = new Schema(
  {
    _id: { type: String, default: () => newId("abe") },
    programId: { type: String, required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    status: { type: String, enum: ["enrolled", "graduated", "removed"], default: "enrolled", index: true },
    completedMilestoneIds: { type: [String], default: [] },
    enrolledAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true},
);

AmbassadorEnrollmentSchema.index({ programId: 1, creatorId: 1 }, { unique: true });

export type AmbassadorEnrollment = InferSchemaType<typeof AmbassadorEnrollmentSchema> & { _id: Types.ObjectId; pub_id: string };
export const AmbassadorEnrollmentModel = model<AmbassadorEnrollment>(
  "AmbassadorEnrollment",
  AmbassadorEnrollmentSchema,
);
