import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventMediaSchema = new Schema(
  {
    pub_id: pubIdField("emd"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    fileId: { type: Schema.Types.ObjectId, ref: 'File', required: true, index: true },
    uploadedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    caption: { type: String, maxLength: 2000 },
    kind: { type: String, enum: ["photo", "video"], default: "photo", index: true },
  },
  { timestamps: true},
);

EventMediaSchema.index({ eventId: 1, createdAt: -1 });

export type EventMedia = InferSchemaType<typeof EventMediaSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventMediaModel = model<EventMedia>("EventMedia", EventMediaSchema);
