import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const BilwaWishlistSchema = new Schema(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "BilwaCustomer",
      required: true,
      index: true,
    },
    sku: { type: String, required: true, trim: true },
  },
  { timestamps: true, collection: "bilwa_wishlist_items" },
);

BilwaWishlistSchema.index({ customerId: 1, sku: 1 }, { unique: true });

export type BilwaWishlistItem = InferSchemaType<typeof BilwaWishlistSchema> & {
  _id: Types.ObjectId;
};
export const BilwaWishlistModel = model<BilwaWishlistItem>(
  "BilwaWishlistItem",
  BilwaWishlistSchema,
);
