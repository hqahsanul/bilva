import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const ButtonClickSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    kind: { type: String, required: true },
    clicks: { type: Number, default: 0 },
  },
  { _id: false },
);

const LocationSchema = new Schema(
  {
    country: { type: String, required: true },
    region: { type: String },
    visitors: { type: Number, default: 0 },
  },
  { _id: false },
);

/** Daily rollup for store visitor heatmaps (buttons, scroll, geo). */
const StoreHeatmapDailySchema = new Schema(
  {
    pub_id: pubIdField("shd"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    date: { type: String, required: true },
    buttons: { type: [ButtonClickSchema], default: [] },
    scroll25: { type: Number, default: 0 },
    scroll50: { type: Number, default: 0 },
    scroll75: { type: Number, default: 0 },
    scroll100: { type: Number, default: 0 },
    sessions: { type: Number, default: 0 },
    deviceMobile: { type: Number, default: 0 },
    deviceTablet: { type: Number, default: 0 },
    deviceDesktop: { type: Number, default: 0 },
    locations: { type: [LocationSchema], default: [] },
  },
  { timestamps: true},
);

StoreHeatmapDailySchema.index({ storeId: 1, date: 1 }, { unique: true });

export type StoreHeatmapDaily = InferSchemaType<typeof StoreHeatmapDailySchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreHeatmapDailyModel = model<StoreHeatmapDaily>("StoreHeatmapDaily", StoreHeatmapDailySchema);
