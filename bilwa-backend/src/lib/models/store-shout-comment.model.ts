import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const StoreShoutCommentSchema = new Schema(
  {
    pub_id: pubIdField("shc"),
    storeId: { type: Schema.Types.ObjectId, ref: "StorePage", required: true, index: true },
    linkId: { type: String, required: true, index: true },
    authorName: { type: String, trim: true, maxlength: 80 },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    visitorId: { type: String, trim: true, maxlength: 80 },
  },
  { timestamps: true },
);

StoreShoutCommentSchema.index({ storeId: 1, linkId: 1, createdAt: -1 });

export type StoreShoutComment = InferSchemaType<typeof StoreShoutCommentSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const StoreShoutCommentModel = model<StoreShoutComment>("StoreShoutComment", StoreShoutCommentSchema);
