import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const EventReportSchema = new Schema(
  {
    pub_id: pubIdField("erp"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    reporterUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetUserId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    reason: { type: String, required: true, trim: true },
    details: { type: String, maxLength: 5000 },
    status: { type: String, enum: ["open", "resolved", "dismissed"], default: "open", index: true },
    resolvedAt: Date,
    resolvedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true},
);

EventReportSchema.index({ eventId: 1, status: 1, createdAt: -1 });

export type EventReport = InferSchemaType<typeof EventReportSchema> & { _id: Types.ObjectId; pub_id: string };
export const EventReportModel = model<EventReport>("EventReport", EventReportSchema);
