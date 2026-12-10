import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const BilwaCartItemSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 1, max: 20 },
  },
  { _id: false },
);

/** One bag per customer. Item quantity is replaced, never appended twice for the same SKU. */
const BilwaCartSchema = new Schema(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "BilwaCustomer",
      required: true,
      unique: true,
      index: true,
    },
    items: { type: [BilwaCartItemSchema], default: [] },
  },
  { timestamps: true, collection: "bilwa_carts" },
);

export type BilwaCart = InferSchemaType<typeof BilwaCartSchema> & { _id: Types.ObjectId };
export const BilwaCartModel = model<BilwaCart>("BilwaCart", BilwaCartSchema);
