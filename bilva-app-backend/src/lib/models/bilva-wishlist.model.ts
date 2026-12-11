import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const BilvaWishlistSchema = new Schema(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "BilvaCustomer",
      required: true,
      index: true,
    },
    sku: { type: String, required: true, trim: true },
  },
  { timestamps: true, collection: "bilwa_wishlist_items" },
);

BilvaWishlistSchema.index({ customerId: 1, sku: 1 }, { unique: true });

export type BilvaWishlistItem = InferSchemaType<typeof BilvaWishlistSchema> & {
  _id: Types.ObjectId;
};
export const BilvaWishlistModel = model<BilvaWishlistItem>(
  "BilvaWishlistItem",
  BilvaWishlistSchema,
);
