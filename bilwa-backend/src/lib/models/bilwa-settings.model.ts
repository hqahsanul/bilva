import { Schema, model, type InferSchemaType, type Types } from "mongoose";

/** Singleton workspace settings document (`key: "workspace"`). */
const BilwaSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "workspace", trim: true },
    name: { type: String, required: true, default: "Bilva", trim: true },
    currency: { type: String, required: true, default: "INR", trim: true },
    timezone: { type: String, required: true, default: "Asia/Kolkata", trim: true },
  },
  { timestamps: true, collection: "bilwa_settings" },
);

export type BilwaSettings = InferSchemaType<typeof BilwaSettingsSchema> & {
  _id: Types.ObjectId;
};

export const BilwaSettingsModel = model<BilwaSettings>("BilwaSettings", BilwaSettingsSchema);

export const DEFAULT_BILWA_SETTINGS = {
  name: "Bilva",
  currency: "INR",
  timezone: "Asia/Kolkata",
} as const;

export async function getOrCreateBilwaSettings() {
  const existing = await BilwaSettingsModel.findOne({ key: "workspace" }).lean();
  if (existing) return existing;
  return BilwaSettingsModel.create({
    key: "workspace",
    ...DEFAULT_BILWA_SETTINGS,
  });
}
