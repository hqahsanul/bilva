import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const HireSchema = new Schema(
  {
    pub_id: pubIdField("hir"),
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    invitationId: { type: Schema.Types.ObjectId, ref: 'Invitation', required: true, index: true },
    contractUrl: String,
    completedAt: Date,
  },
  { timestamps: true},
);

HireSchema.index({ campaignId: 1, creatorId: 1 }, { unique: true });

export type Hire = InferSchemaType<typeof HireSchema> & { _id: Types.ObjectId; pub_id: string };
export const HireModel = model<Hire>("Hire", HireSchema);
