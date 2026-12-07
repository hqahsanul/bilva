import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILWA_METALS = ["Gold", "Silver"] as const;

const BilwaMetalRateSchema = new Schema(
  {
    pub_id: pubIdField("mrate"),
    metal: { type: String, enum: BILWA_METALS, required: true },
    purity: { type: String, required: true, trim: true },
    ratePerGram: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: "INR", trim: true },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true, collection: "bilwa_metal_rates" },
);

BilwaMetalRateSchema.index({ metal: 1, purity: 1 }, { unique: true });

export type BilwaMetalRate = InferSchemaType<typeof BilwaMetalRateSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilwaMetalRateModel = model<BilwaMetalRate>("BilwaMetalRate", BilwaMetalRateSchema);
