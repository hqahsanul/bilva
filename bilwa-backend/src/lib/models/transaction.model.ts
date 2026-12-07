import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const TransactionSchema = new Schema(
  {
    pub_id: pubIdField("txn"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true, index: true },
    type: {
      type: String,
      enum: [
        "topup",
        "deposit",
        "campaign-spend",
        "event-ticket",
        "header-rent-hold",
        "header-rent-release",
        "header-rent-refund",
        "sponsorship-hold",
        "sponsorship-payout",
        "payout",
        "refund",
        "fee",
        "clip-campaign-spend",
        "clip-payout",
        "store-purchase",
        "store-sale",
        "store-booking-hold",
        "store-booking-release",
        "store-booking-refund",
        "store-order-hold",
        "store-order-release",
        "store-order-refund",
        "store-tip",
      ],
      required: true,
      index: true,
    },
    amountUSD: { type: Number, required: true },
    status: { type: String, enum: ["pending", "settled", "failed"], default: "settled", index: true },
    /** When `status === "pending"`, funds become available on/after this time. */
    holdUntil: Date,
    description: String,
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', index: true, sparse: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', index: true, sparse: true },
    referenceId: String,
  },
  { timestamps: true},
);

TransactionSchema.index({ userId: 1, createdAt: -1 });
TransactionSchema.index({ walletId: 1, createdAt: -1 });

export type Transaction = InferSchemaType<typeof TransactionSchema> & { _id: Types.ObjectId; pub_id: string };
export const TransactionModel = model<Transaction>("Transaction", TransactionSchema);
