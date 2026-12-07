import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventScannerTokenSchema = new Schema(
  {
    pub_id: pubIdField("est"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    label: { type: String, required: true, trim: true },
    tokenHash: { type: String, required: true, index: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expiresAt: { type: Date, index: true },
    revokedAt: { type: Date, index: true },
    lastUsedAt: Date,
  },
  { timestamps: true},
);

EventScannerTokenSchema.index({ eventId: 1, revokedAt: 1 });

export type EventScannerToken = InferSchemaType<typeof EventScannerTokenSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventScannerTokenModel = model<EventScannerToken>("EventScannerToken", EventScannerTokenSchema);
