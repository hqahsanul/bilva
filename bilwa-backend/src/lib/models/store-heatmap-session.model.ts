import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

/** Per-visitor session for deduping scroll milestones and location (one per store per day). */
const StoreHeatmapSessionSchema = new Schema(
  {
    pub_id: pubIdField("shs"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    sessionId: { type: String, required: true },
    date: { type: String, required: true },
    country: { type: String, maxlength: 2 },
    region: { type: String, maxlength: 80 },
    device: { type: String, enum: ["mobile", "tablet", "desktop"] },
    scrollMilestones: { type: [Number], default: [] },
  },
  { timestamps: true},
);

StoreHeatmapSessionSchema.index({ storeId: 1, sessionId: 1, date: 1 }, { unique: true });

export type StoreHeatmapSession = InferSchemaType<typeof StoreHeatmapSessionSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreHeatmapSessionModel = model<StoreHeatmapSession>(
  "StoreHeatmapSession",
  StoreHeatmapSessionSchema,
);
