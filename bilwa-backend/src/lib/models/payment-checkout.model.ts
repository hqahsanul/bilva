import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const PaymentCheckoutSchema = new Schema(
  {
    pub_id: pubIdField("chk"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ["event_ticket", "wallet_topup", "store_product", "store_cart"], required: true },
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled", "failed"],
      default: "pending",
      index: true,
    },
    amountCents: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "usd" },
    stripeSessionId: { type: String, index: true, sparse: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    completedAt: Date,
  },
  { timestamps: true},
);

PaymentCheckoutSchema.index({ userId: 1, status: 1, createdAt: -1 });

export type PaymentCheckout = InferSchemaType<typeof PaymentCheckoutSchema> & { _id: Types.ObjectId; pub_id: string };
export const PaymentCheckoutModel = model<PaymentCheckout>("PaymentCheckout", PaymentCheckoutSchema);
