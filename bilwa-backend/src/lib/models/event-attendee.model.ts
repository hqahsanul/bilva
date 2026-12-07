import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventAttendeeSchema = new Schema(
  {
    pub_id: pubIdField("eat"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    response: {
      type: String,
      enum: ["going", "maybe", "declined"],
      required: true,
      index: true,
    },
    respondedAt: { type: Date, default: () => new Date(), index: true },
    /** Opt in to attendee networking directory for this event. */
    networkingOptIn: { type: Boolean, default: false, index: true },
  },
  { timestamps: true},
);

EventAttendeeSchema.index({ eventId: 1, userId: 1 }, { unique: true });
EventAttendeeSchema.index({ userId: 1, createdAt: -1 });
EventAttendeeSchema.index({ eventId: 1, networkingOptIn: 1, response: 1 });

export type EventAttendee = InferSchemaType<typeof EventAttendeeSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventAttendeeModel = model<EventAttendee>("EventAttendee", EventAttendeeSchema);
