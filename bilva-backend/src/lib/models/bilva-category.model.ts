import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const BilvaCategorySchema = new Schema(
  {
    pub_id: pubIdField("cat"),
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    /** Parent category pub_id. Empty means this row is a top-level category. */
    parentId: { type: String, default: null, index: true },
    sortOrder: { type: Number, required: true, default: 0, index: true },
    enabled: { type: Boolean, required: true, default: true, index: true },
  },
  { timestamps: true, collection: "bilwa_categories" },
);

export type BilvaCategory = InferSchemaType<typeof BilvaCategorySchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaCategoryModel = model<BilvaCategory>("BilvaCategory", BilvaCategorySchema);
