import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { BILVA_METALS } from "./bilva-metal-rate.model.js";

export const BILVA_PRODUCT_THUMBS = ["gcoin", "scoin", "sbar", "gbar", "rud", "gem", "gift"] as const;

export const BILVA_PRICE_TYPES = ["Live-rate", "Fixed"] as const;
export const BILVA_DOCUMENTATION = ["Ready", "Needs certificate"] as const;
export const BILVA_PRODUCT_STATUS = ["Published", "Draft"] as const;
export const BILVA_SALE_MODES = ["schedule", "immediate"] as const;
export const BILVA_PRODUCT_DOC_STATUSES = ["Pending", "Verified", "Ready"] as const;

const ProductPhotoSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    caption: { type: String, trim: true },
    isCover: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false },
);

const ProductDocumentSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, trim: true },
    status: {
      type: String,
      enum: BILVA_PRODUCT_DOC_STATUSES,
      required: true,
      default: "Pending",
    },
  },
  { _id: false },
);

const BilvaProductSchema = new Schema(
  {
    pub_id: pubIdField("prd"),
    sku: { type: String, required: true, unique: true, trim: true, maxlength: 40, index: true },
    name: { type: String, required: true, trim: true },
    categoryId: String,
    pendingRevision: Schema.Types.Mixed,
    category: { type: String, required: true, trim: true, index: true },
    detailLine: { type: String, required: true, trim: true, default: "" },
    metalLine: { type: String, required: true, trim: true, default: "" },
    thumb: { type: String, enum: BILVA_PRODUCT_THUMBS, required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    price: { type: Number, required: true, min: 0 },
    priceType: { type: String, enum: BILVA_PRICE_TYPES, required: true, default: "Fixed" },
    packWeight: { type: Number, required: true, min: 0, default: 0 },
    box: { type: String, trim: true, default: "" },
    hsn: { type: String, trim: true, default: "" },
    documentation: {
      type: String,
      enum: BILVA_DOCUMENTATION,
      required: true,
      default: "Ready",
    },
    status: { type: String, enum: BILVA_PRODUCT_STATUS, required: true, default: "Draft", index: true },
    purity: { type: String, trim: true },
    metalWeightG: { type: Number, min: 0 },

    metal: { type: String, enum: BILVA_METALS },
    productType: { type: String, trim: true },
    /** Storefront collection label (avoid mongoose reserved path `collection`). */
    collectionName: { type: String, trim: true },
    shortDescription: { type: String, trim: true },
    tags: { type: [String], default: [] },
    featuredOnStorefront: { type: Boolean, default: false },
    finish: { type: String, trim: true },
    design: { type: String, trim: true },
    shape: { type: String, trim: true },
    hallmarkRef: { type: String, trim: true },
    lowStockAt: { type: Number, min: 0, default: 10 },
    inStock: { type: Boolean, default: true },
    packLengthCm: { type: Number, min: 0 },
    packWidthCm: { type: Number, min: 0 },
    packHeightCm: { type: Number, min: 0 },
    convenienceFee: { type: Number, min: 0, default: 0 },
    packagingFee: { type: Number, min: 0, default: 0 },
    insuranceCost: { type: Number, min: 0, default: 0 },
    shippingFee: { type: Number, min: 0, default: 0 },
    insuranceCoveredByBilva: { type: Boolean, default: true },
    saleEnabled: { type: Boolean, default: false },
    discountPercent: { type: Number, min: 0, max: 100, default: 0 },
    saleStarts: { type: Date, default: null },
    saleEnds: { type: Date, default: null },
    saleMode: { type: String, enum: BILVA_SALE_MODES, default: "schedule" },
    metalRatePerGram: { type: Number, min: 0 },
    gstPercent: { type: Number, min: 0, default: 3 },
    photos: { type: [ProductPhotoSchema], default: [] },
    documents: { type: [ProductDocumentSchema], default: [] },
    showCertificateOnPage: { type: Boolean, default: true },
    publishTo: { type: String, trim: true },
    visibleInSearch: { type: Boolean, default: true },
    wizardStep: { type: Number, min: 1, max: 4, default: 1 },
  },
  { timestamps: true, collection: "bilwa_products" },
);

export type BilvaProduct = InferSchemaType<typeof BilvaProductSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaProductModel = model<BilvaProduct>("BilvaProduct", BilvaProductSchema);
