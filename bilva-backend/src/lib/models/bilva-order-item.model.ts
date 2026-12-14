import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const BilvaOrderItemSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "BilvaOrder",
      required: true,
      index: true,
    },
    sku: { type: String, required: true, trim: true, index: true },
    image: String,
    category: String,
    certificates: [{ name: String, url: String }],
    name: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: "" },
    purity: { type: String, trim: true, default: "" },
    weight: { type: String, trim: true, default: "" },
    qty: { type: Number, required: true, min: 1, default: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, collection: "bilwa_order_items" },
);

export type BilvaOrderItem = InferSchemaType<typeof BilvaOrderItemSchema> & {
  _id: Types.ObjectId;
};
export const BilvaOrderItemModel = model<BilvaOrderItem>("BilvaOrderItem", BilvaOrderItemSchema);
