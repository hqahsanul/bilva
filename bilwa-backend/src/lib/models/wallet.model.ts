import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const WalletSchema = new Schema(
  {
    pub_id: pubIdField("wal"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    balanceUSD: { type: Number, default: 0 },
    pendingUSD: { type: Number, default: 0 },
    payoutAvailableUSD: { type: Number, default: 0 },
    currency: { type: String, default: "USD" },
  },
  { timestamps: true},
);

export type Wallet = InferSchemaType<typeof WalletSchema> & { _id: Types.ObjectId; pub_id: string };
export const WalletModel = model<Wallet>("Wallet", WalletSchema);
