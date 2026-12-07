import { Schema, model, type InferSchemaType } from "mongoose";
import { attachMediaKeyPreSave } from "../storage/mediaKey.js";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const STORE_PRODUCT_TYPES = [
  "digital",
  "external",
  "course",
  "physical",
  "menu_item",
  "service",
] as const;

const LessonSchema = new Schema(
  {
    id: { type: String, default: () => newId("les") },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, maxlength: 8000 },
    videoUrl: { type: String, trim: true },
    durationMin: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const ProductColorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    hex: { type: String, trim: true, maxlength: 7 },
  },
  { _id: false },
);

const StoreProductSchema = new Schema(
  {
    pub_id: pubIdField("spr"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, maxlength: 4000 },
    /** Group items on menu/shop pages (e.g. "Starters", "Merch"). */
    category: { type: String, trim: true, maxlength: 80, index: true },
    type: { type: String, enum: STORE_PRODUCT_TYPES, default: "digital" },
    priceUSD: { type: Number, required: true, min: 0 },
    coverImageUrl: String,
    /** For `digital`: the downloadable asset URL (from uploads). */
    fileUrl: String,
    fileName: String,
    /** For `external`: where the buyer is sent (affiliate / off-platform). */
    externalUrl: String,
    /** For `course`: the curriculum delivered to buyers after purchase. */
    lessons: { type: [LessonSchema], default: [] },
    /** For `physical`: selectable colour options buyers pick at checkout. */
    colors: { type: [ProductColorSchema], default: [] },
    /** For `physical`: selectable size options buyers pick at checkout. */
    sizes: { type: [String], default: [] },
    published: { type: Boolean, default: false, index: true },
    /** When true, purchases decrement `inventoryQty` and block at zero. */
    trackInventory: { type: Boolean, default: false },
    inventoryQty: { type: Number, default: 0, min: 0 },
    salesCount: { type: Number, default: 0 },
    revenueUSD: { type: Number, default: 0 },
  },
  { timestamps: true},
);

StoreProductSchema.index({ storeId: 1, published: 1, createdAt: -1 });
attachMediaKeyPreSave(StoreProductSchema, ["coverImageUrl", "fileUrl"]);

export type StoreProduct = InferSchemaType<typeof StoreProductSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreProductModel = model<StoreProduct>("StoreProduct", StoreProductSchema);
