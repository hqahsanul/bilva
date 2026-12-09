import { Schema, model, type InferSchemaType, type Types } from "mongoose";

export const BILWA_HISTORY_KINDS = ["customer", "staff"] as const;

const BilwaOrderHistorySchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "BilwaOrder",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    detail: { type: String, required: true, trim: true, default: "" },
    at: { type: Date, required: true, default: () => new Date(), index: true },
    kind: { type: String, enum: BILWA_HISTORY_KINDS, required: true, default: "staff" },
    createdBy: { type: String, trim: true },
  },
  { timestamps: true, collection: "bilwa_order_history" },
);

export type BilwaOrderHistory = InferSchemaType<typeof BilwaOrderHistorySchema> & {
  _id: Types.ObjectId;
};
export const BilwaOrderHistoryModel = model<BilwaOrderHistory>(
  "BilwaOrderHistory",
  BilwaOrderHistorySchema,
);
