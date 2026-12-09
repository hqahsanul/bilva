import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILWA_FILTER_SURFACES = [
  "gifting",
  "corporate",
  "coins-bars",
  "silver-coins-bars",
  "search",
  "gemstones",
  "rudraksh",
  "best-sellers",
  "signature",
] as const;

export const BILWA_FILTER_OPTION_TYPES = ["checkbox", "radio", "color"] as const;

const FilterOptionSchema = new Schema(
  {
    optionId: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    /** Swatch colour (hex) for `color` groups. */
    color: { type: String, trim: true },
    sortOrder: { type: Number, required: true, default: 0 },
    enabled: { type: Boolean, required: true, default: true },
  },
  { _id: false },
);

const BilwaCatalogFilterSchema = new Schema(
  {
    pub_id: pubIdField("flt"),
    surface: {
      type: String,
      enum: BILWA_FILTER_SURFACES,
      required: true,
      index: true,
    },
    key: { type: String, required: true, trim: true, lowercase: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: BILWA_FILTER_OPTION_TYPES,
      required: true,
      default: "checkbox",
    },
    note: { type: String, trim: true, default: "" },
    sortOrder: { type: Number, required: true, default: 0, index: true },
    enabled: { type: Boolean, required: true, default: true, index: true },
    options: { type: [FilterOptionSchema], default: [] },
  },
  { timestamps: true, collection: "bilwa_catalog_filters" },
);

BilwaCatalogFilterSchema.index({ surface: 1, key: 1 }, { unique: true });

export type BilwaCatalogFilter = InferSchemaType<typeof BilwaCatalogFilterSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};

export const BilwaCatalogFilterModel = model<BilwaCatalogFilter>(
  "BilwaCatalogFilter",
  BilwaCatalogFilterSchema,
);
