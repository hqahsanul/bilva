import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventBanSchema = new Schema(
  {
    pub_id: pubIdField("ebn"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: { type: String, maxLength: 2000 },
    bannedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true},
);

EventBanSchema.index({ eventId: 1, userId: 1 }, { unique: true });

export type EventBan = InferSchemaType<typeof EventBanSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventBanModel = model<EventBan>("EventBan", EventBanSchema);
