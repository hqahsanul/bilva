import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const WithdrawalMethodSchema = new Schema(
  {
    pub_id: pubIdField("wmt"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ["bank", "paypal"], required: true },
    label: String,
    primary: { type: Boolean, default: false, index: true },
    bank: {
      bankName: String,
      accountHolderName: String,
      last4: String,
      country: String,
      currency: String,
    },
    paypal: {
      email: String,
    },
  },
  { timestamps: true},
);

WithdrawalMethodSchema.index({ userId: 1, primary: -1, createdAt: -1 });

export type WithdrawalMethod = InferSchemaType<typeof WithdrawalMethodSchema> & { _id: Types.ObjectId; pub_id: string };
export const WithdrawalMethodModel = model<WithdrawalMethod>("WithdrawalMethod", WithdrawalMethodSchema);
