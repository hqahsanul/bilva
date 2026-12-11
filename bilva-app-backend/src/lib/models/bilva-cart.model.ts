import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const BilvaCartItemSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 1, max: 20 },
  },
  { _id: false },
);

/** One bag per customer. Item quantity is replaced, never appended twice for the same SKU. */
const BilvaCartSchema = new Schema(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "BilvaCustomer",
      required: true,
      unique: true,
      index: true,
    },
    items: { type: [BilvaCartItemSchema], default: [] },
  },
  { timestamps: true, collection: "bilwa_carts" },
);

export type BilvaCart = InferSchemaType<typeof BilvaCartSchema> & { _id: Types.ObjectId };
export const BilvaCartModel = model<BilvaCart>("BilvaCart", BilvaCartSchema);
