import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILWA_LANDING_PAGE_KEYS = [
  "global",
  "home",
  "gifting",
  "corporate-gifting",
  "gold-coins-and-bars",
  "silver-coins-and-bars",
  "rudraksh",
  "gemstones",
  "signature-collection",
  "best-sellers",
  "search",
  "search-discover",
  "contact",
  "faq",
  "policies",
  "privacy",
  "terms",
  "refund",
  "make-it-personal",
  "pdp-lakshmi-gold",
  "pdp-lakshmi-silver",
  "pdp-five-mukhi",
  "bag",
  "wishlist",
  "checkout",
  "my-account",
  "login",
  "corporate-enquiry",
  "gifting-enquiry",
] as const;

export const BILWA_LANDING_SECTION_TYPES = [
  "nav",
  "footer",
  "hero_carousel",
  "metal_rates",
  "collection_tiles",
  "product_shelf",
  "legacy_story",
  "small_denominations",
  "occasion_tabs",
  "how_it_works",
  "confidence",
  "rich_page",
  "list_page_chrome",
  "pdp_chrome",
  "search_overlay",
  "form_chrome",
  "commerce_chrome",
] as const;

const BilwaLandingSectionSchema = new Schema(
  {
    pub_id: pubIdField("lnd"),
    pageKey: {
      type: String,
      enum: BILWA_LANDING_PAGE_KEYS,
      required: true,
      index: true,
    },
    sectionKey: { type: String, required: true, trim: true, lowercase: true },
    type: {
      type: String,
      enum: BILWA_LANDING_SECTION_TYPES,
      required: true,
      index: true,
    },
    label: { type: String, required: true, trim: true },
    sortOrder: { type: Number, required: true, default: 0, index: true },
    enabled: { type: Boolean, required: true, default: true, index: true },
    payload: { type: Schema.Types.Mixed, required: true, default: {} },
  },
  { timestamps: true, collection: "bilwa_landing_sections" },
);

BilwaLandingSectionSchema.index({ pageKey: 1, sectionKey: 1 }, { unique: true });

export type BilwaLandingSection = InferSchemaType<typeof BilwaLandingSectionSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};

export const BilwaLandingSectionModel = model<BilwaLandingSection>(
  "BilwaLandingSection",
  BilwaLandingSectionSchema,
);
