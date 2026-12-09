import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const NotificationSchema = new Schema(
  {
    pub_id: pubIdField("ntf"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, required: true, index: true },
    title: { type: String, required: true },
    body: String,
    link: String,
    read: { type: Boolean, default: false, index: true },
    meta: Schema.Types.Mixed,
  },
  { timestamps: true},
);

NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export type Notification = InferSchemaType<typeof NotificationSchema> & { _id: Types.ObjectId; pub_id: string };
export const NotificationModel = model<Notification>("Notification", NotificationSchema);
