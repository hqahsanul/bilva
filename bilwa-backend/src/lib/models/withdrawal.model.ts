import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const WithdrawalSchema = new Schema(
  {
    pub_id: pubIdField("wdr"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    methodId: { type: String, required: true, index: true },
    amountUSD: { type: Number, required: true },
    feeUSD: { type: Number, default: 0 },
    netUSD: { type: Number, required: true },
    status: {
      type: String,
      enum: ["requested", "processing", "paid", "failed"],
      default: "requested",
      index: true,
    },
    paidAt: Date,
    failureReason: String,
  },
  { timestamps: true},
);

WithdrawalSchema.index({ userId: 1, createdAt: -1 });

export type Withdrawal = InferSchemaType<typeof WithdrawalSchema> & { _id: Types.ObjectId; pub_id: string };
export const WithdrawalModel = model<Withdrawal>("Withdrawal", WithdrawalSchema);
