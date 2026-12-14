import { Schema, model, type InferSchemaType, type Types } from "mongoose";

/** Singleton workspace settings document (`key: "workspace"`). */
const BilvaSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "workspace", trim: true },
    name: { type: String, required: true, default: "Bilva", trim: true },
    currency: { type: String, required: true, default: "INR", trim: true },
    timezone: { type: String, required: true, default: "Asia/Kolkata", trim: true },
    /** When true, orders are handed to the configured delivery partner. */
    deliveryByPartner: { type: Boolean, required: true, default: false },
    deliveryPartnerName: { type: String, trim: true, default: "" },
    /** Shared secret the partner sends as `x-bilva-delivery-secret`. */
    deliveryWebhookSecret: { type: String, trim: true, default: "" },
    /** Optional HTTPS endpoint polled for `{ status }` by tracking number. */
    deliveryStatusUrl: { type: String, trim: true, default: "" },
  },
  { timestamps: true, collection: "bilwa_settings" },
);

export type BilvaSettings = InferSchemaType<typeof BilvaSettingsSchema> & {
  _id: Types.ObjectId;
};

export const BilvaSettingsModel = model<BilvaSettings>("BilvaSettings", BilvaSettingsSchema);

export const DEFAULT_BILVA_SETTINGS = {
  name: "Bilva",
  currency: "INR",
  timezone: "Asia/Kolkata",
  deliveryByPartner: false,
  deliveryPartnerName: "",
  deliveryWebhookSecret: "",
  deliveryStatusUrl: "",
} as const;

export function serializeBilvaSettings(settings: {
  name?: string | null;
  currency?: string | null;
  timezone?: string | null;
  deliveryByPartner?: boolean | null;
  deliveryPartnerName?: string | null;
  deliveryWebhookSecret?: string | null;
  deliveryStatusUrl?: string | null;
}) {
  return {
    name: settings.name || DEFAULT_BILVA_SETTINGS.name,
    currency: settings.currency || DEFAULT_BILVA_SETTINGS.currency,
    timezone: settings.timezone || DEFAULT_BILVA_SETTINGS.timezone,
    deliveryByPartner: settings.deliveryByPartner === true,
    deliveryPartnerName: settings.deliveryPartnerName ?? "",
    deliveryWebhookSecret: "",
    webhookConfigured: Boolean(settings.deliveryWebhookSecret),
    deliveryStatusUrl: settings.deliveryStatusUrl ?? "",
  };
}

export async function getOrCreateBilvaSettings() {
  return BilvaSettingsModel.findOneAndUpdate(
    { key: "workspace" },
    { $setOnInsert: { key: "workspace", ...DEFAULT_BILVA_SETTINGS } },
    { upsert: true, new: true },
  )
    .lean()
    .orFail();
}
