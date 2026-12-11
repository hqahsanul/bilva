import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILVA_METALS = ["Gold", "Silver"] as const;

const BilvaMetalRateSchema = new Schema(
  {
    pub_id: pubIdField("mrate"),
    metal: { type: String, enum: BILVA_METALS, required: true },
    purity: { type: String, required: true, trim: true },
    ratePerGram: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: "INR", trim: true },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true, collection: "bilwa_metal_rates" },
);

BilvaMetalRateSchema.index({ metal: 1, purity: 1 }, { unique: true });

export type BilvaMetalRate = InferSchemaType<typeof BilvaMetalRateSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaMetalRateModel = model<BilvaMetalRate>("BilvaMetalRate", BilvaMetalRateSchema);
