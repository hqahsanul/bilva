import { Schema, model, type InferSchemaType } from "mongoose";
import { attachMediaKeyPreSave } from "../storage/mediaKey.js";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const STORE_THEMES = ["midnight", "sunset", "mono", "ocean", "forest", "candy"] as const;
export const STORE_BUTTON_STYLES = ["rounded", "pill", "square", "outline"] as const;
export const STORE_FONTS = ["sans", "display"] as const;
export const STORE_LINK_TYPES = ["link", "social", "product", "embed"] as const;
/** What kind of online store this page primarily is. */
export const STORE_KINDS = ["link_bio", "shop", "menu", "services", "mixed"] as const;
/** Geographic scope of where the store sells/ships products. */
export const STORE_SELLING_MODES = ["self", "all", "multi", "single"] as const;

const StoreLinkSchema = new Schema(
  {
    id: { type: String, default: () => newId("slk") },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    url: { type: String, required: true, trim: true },
    coverImageUrl: String,
    type: { type: String, enum: STORE_LINK_TYPES, default: "link" },
    icon: { type: String, trim: true },
    /** profile = social account URL; content = post/reel/video URL */
    socialLinkKind: { type: String, enum: ["profile", "content"] },
    /** For content links: cover card vs in-page embed player */
    contentDisplayMode: { type: String, enum: ["cover", "embed"] },
    active: { type: Boolean, default: true },
    /** Require Connect unlock before opening link */
    exclusive: { type: Boolean, default: false },
    /** Optional scheduling — link only shows between these times. */
    startsAt: Date,
    endsAt: Date,
    clicks: { type: Number, default: 0 },
    /** Shout post fields (icon === "shout") */
    postedAt: Date,
    shoutMediaUrls: [String],
    shoutViews: { type: Number, default: 0 },
    shoutLikes: { type: Number, default: 0 },
    shoutShares: { type: Number, default: 0 },
    shoutReshares: { type: Number, default: 0 },
    shoutCommentCount: { type: Number, default: 0 },
  },
  { _id: false },
);

const StoreSocialSchema = new Schema(
  {
    instagram: String,
    tiktok: String,
    youtube: String,
    x: String,
    facebook: String,
    threads: String,
    snapchat: String,
    linkedin: String,
    pinterest: String,
    discord: String,
    telegram: String,
    whatsapp: String,
    spotify: String,
    twitch: String,
    onlyfans: String,
    website: String,
  },
  { _id: false },
);

const StoreThemeSchema = new Schema(
  {
    preset: { type: String, enum: STORE_THEMES, default: "mono" },
    accentColor: { type: String, default: "" },
    buttonStyle: { type: String, enum: STORE_BUTTON_STYLES, default: "rounded" },
    font: { type: String, enum: STORE_FONTS, default: "sans" },
  },
  { _id: false },
);

const LeadCaptureSchema = new Schema(
  {
    enabled: { type: Boolean, default: false },
    title: { type: String, default: "Join my list" },
    description: { type: String, default: "" },
    collectName: { type: Boolean, default: true },
    collectPhone: { type: Boolean, default: false },
    buttonLabel: { type: String, default: "Subscribe" },
  },
  { _id: false },
);

const BookingServiceSchema = new Schema(
  {
    id: { type: String, default: () => newId("bsv") },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    durationMin: { type: Number, default: 30, min: 5, max: 1440 },
    priceUSD: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
  },
  { _id: false },
);

const SellingScopeSchema = new Schema(
  {
    /** self = ship only from/within the creator's own country (default). */
    mode: { type: String, enum: STORE_SELLING_MODES, default: "self" },
    /** Selected ISO country names for `single` (one entry) or `multi` (several). */
    countries: { type: [String], default: [] },
  },
  { _id: false },
);

const BookingConfigSchema = new Schema(
  {
    enabled: { type: Boolean, default: false },
    title: { type: String, default: "Book a session" },
    description: { type: String, default: "" },
    services: { type: [BookingServiceSchema], default: [] },
  },
  { _id: false },
);

const StorePageSchema = new Schema(
  {
    pub_id: pubIdField("stp"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerType: { type: String, enum: ["brand", "creator"], required: true },
    slug: { type: String, required: true, trim: true, lowercase: true, index: true },
    storeKind: { type: String, enum: STORE_KINDS, default: "mixed", index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    headline: { type: String, maxlength: 200 },
    bio: { type: String, maxlength: 2000 },
    avatarUrl: String,
    theme: { type: StoreThemeSchema, default: () => ({}) },
    social: { type: StoreSocialSchema, default: () => ({}) },
    leadCapture: { type: LeadCaptureSchema, default: () => ({}) },
    booking: { type: BookingConfigSchema, default: () => ({}) },
    links: { type: [StoreLinkSchema], default: [] },
    /** Owner-managed product categories used to organize physical inventory. */
    productCategories: { type: [String], default: [] },
    /** Where the store sells/ships products (geographic scope). */
    sellingScope: { type: SellingScopeSchema, default: () => ({}) },
    published: { type: Boolean, default: false, index: true },
    stats: {
      views: { type: Number, default: 0 },
      clicks: { type: Number, default: 0 },
    },
  },
  { timestamps: true},
);

StorePageSchema.index({ slug: 1 }, { unique: true });
attachMediaKeyPreSave(StorePageSchema, ["avatarUrl"]);

export type StorePage = InferSchemaType<typeof StorePageSchema> & { _id: Types.ObjectId; pub_id: string };
export const StorePageModel = model<StorePage>("StorePage", StorePageSchema);
