import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const OrganizerReportScheduleSchema = new Schema(
  {
    pub_id: pubIdField("ors"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerKind: { type: String, enum: ["brand", "creator"], required: true },
    ownerId: { type: String, required: true, index: true },
    scope: { type: String, enum: ["all_events", "event"], required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', index: true },
    frequency: { type: String, enum: ["weekly", "monthly"], required: true },
    format: { type: String, enum: ["csv"], default: "csv" },
    timezone: { type: String, default: "UTC" },
    nextRunAt: { type: Date, required: true, index: true },
    lastRunAt: Date,
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true},
);

OrganizerReportScheduleSchema.index({ userId: 1, active: 1 });

export type OrganizerReportSchedule = InferSchemaType<typeof OrganizerReportScheduleSchema> & { _id: Types.ObjectId; pub_id: string };
export const OrganizerReportScheduleModel = model<OrganizerReportSchedule>(
  "OrganizerReportSchedule",
  OrganizerReportScheduleSchema,
);
