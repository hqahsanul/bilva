import { Schema, model, type InferSchemaType, type Types } from "mongoose";

export const BILVA_HISTORY_KINDS = ["customer", "staff"] as const;

const BilvaOrderHistorySchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "BilvaOrder",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    detail: { type: String, required: true, trim: true, default: "" },
    at: { type: Date, required: true, default: () => new Date(), index: true },
    kind: { type: String, enum: BILVA_HISTORY_KINDS, required: true, default: "staff" },
    createdBy: { type: String, trim: true },
  },
  { timestamps: true, collection: "bilwa_order_history" },
);

export type BilvaOrderHistory = InferSchemaType<typeof BilvaOrderHistorySchema> & {
  _id: Types.ObjectId;
};
export const BilvaOrderHistoryModel = model<BilvaOrderHistory>(
  "BilvaOrderHistory",
  BilvaOrderHistorySchema,
);
