import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const EventViewSchema = new Schema(
  {
    pub_id: pubIdField("evw"),
    eventId: { type: String, required: true, index: true },
    ipHash: { type: String, required: true },
    day: { type: String, required: true, index: true }, // YYYY-MM-DD
  },
  { timestamps: true }
);

// Prevent duplicate views per IP per day
EventViewSchema.index({ eventId: 1, ipHash: 1, day: 1 }, { unique: true });

export type EventView = InferSchemaType<typeof EventViewSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventViewModel = model<EventView>("EventView", EventViewSchema);
