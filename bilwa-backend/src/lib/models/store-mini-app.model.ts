import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const STORE_MINI_APP_TYPES = ["poll", "quiz", "tip_calculator", "tip_collector", "countdown", "event_rsvp"] as const;

const StoreMiniAppOptionSchema = new Schema(
  {
    id: { type: String, default: () => newId("opt") },
    label: { type: String, required: true, maxlength: 160 },
    votes: { type: Number, default: 0 },
    correct: { type: Boolean, default: false },
  },
  { _id: false },
);

const StoreMiniAppSchema = new Schema(
  {
    pub_id: pubIdField("sma"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: STORE_MINI_APP_TYPES, required: true },
    title: { type: String, required: true, maxlength: 160 },
    description: { type: String, maxlength: 1000 },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    options: { type: [StoreMiniAppOptionSchema], default: [] },
    settings: { type: Schema.Types.Mixed, default: () => ({}) },
    stats: {
      views: { type: Number, default: 0 },
      interactions: { type: Number, default: 0 },
      completions: { type: Number, default: 0 },
    },
  },
  { timestamps: true},
);

StoreMiniAppSchema.index({ storeId: 1, active: 1, order: 1 });

export type StoreMiniApp = InferSchemaType<typeof StoreMiniAppSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreMiniAppModel = model<StoreMiniApp>("StoreMiniApp", StoreMiniAppSchema);
