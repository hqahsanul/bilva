import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

/** Daily rollup of store page traffic for analytics charts. */
const StoreVisitSchema = new Schema(
  {
    pub_id: pubIdField("stv"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    /** YYYY-MM-DD (UTC) */
    date: { type: String, required: true },
    views: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true},
);

StoreVisitSchema.index({ storeId: 1, date: 1 }, { unique: true });

export type StoreVisit = InferSchemaType<typeof StoreVisitSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreVisitModel = model<StoreVisit>("StoreVisit", StoreVisitSchema);
