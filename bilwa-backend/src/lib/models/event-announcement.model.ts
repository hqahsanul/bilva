import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventAnnouncementSchema = new Schema(
  {
    pub_id: pubIdField("ean"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    /** Users notified (RSVP + ticket holders), excluding author; 0 if event was not published. */
    recipientCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true},
);

EventAnnouncementSchema.index({ eventId: 1, createdAt: -1 });

export type EventAnnouncement = InferSchemaType<typeof EventAnnouncementSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventAnnouncementModel = model<EventAnnouncement>("EventAnnouncement", EventAnnouncementSchema);
