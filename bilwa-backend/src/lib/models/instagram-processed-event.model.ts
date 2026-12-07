import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

/** Prevents duplicate webhook processing for the same Meta event id and stores webhook event log details. */
const InstagramProcessedEventSchema = new Schema(
  {
    pub_id: pubIdField("ige"),
    eventKey: { type: String, required: true, unique: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ["comment", "message"], required: true },
    text: { type: String },
    fromId: { type: String },
    fromUsername: { type: String },
    mediaId: { type: String },
    commentId: { type: String },
    replyText: { type: String },
    repliedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false }},
);

export type InstagramProcessedEvent = InferSchemaType<typeof InstagramProcessedEventSchema> & { _id: Types.ObjectId; pub_id: string };
export const InstagramProcessedEventModel = model<InstagramProcessedEvent>(
  "InstagramProcessedEvent",
  InstagramProcessedEventSchema,
);
