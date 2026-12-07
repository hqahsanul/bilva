import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventLiveUpdateSchema = new Schema(
  {
    pub_id: pubIdField("elu"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    type: {
      type: String,
      enum: ["announcement", "check_in", "ticket_booked"],
      required: true,
      index: true,
    },
    payload: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true},
);

EventLiveUpdateSchema.index({ eventId: 1, createdAt: -1 });

export type EventLiveUpdate = InferSchemaType<typeof EventLiveUpdateSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventLiveUpdateModel = model<EventLiveUpdate>("EventLiveUpdate", EventLiveUpdateSchema);
