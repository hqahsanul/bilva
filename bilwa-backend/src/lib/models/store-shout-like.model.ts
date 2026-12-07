import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";

const StoreShoutLikeSchema = new Schema(
  {
    storeId: { type: Schema.Types.ObjectId, ref: "StorePage", required: true, index: true },
    linkId: { type: String, required: true, index: true },
    visitorId: { type: String, required: true, trim: true, maxlength: 80 },
  },
  { timestamps: true },
);

StoreShoutLikeSchema.index({ storeId: 1, linkId: 1, visitorId: 1 }, { unique: true });

export type StoreShoutLike = InferSchemaType<typeof StoreShoutLikeSchema> & { _id: Types.ObjectId };
export const StoreShoutLikeModel = model<StoreShoutLike>("StoreShoutLike", StoreShoutLikeSchema);
