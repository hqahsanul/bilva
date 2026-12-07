import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const PLATFORM_REPORT_TARGET_TYPES = [
  "creator",
  "brand",
  "user",
  "event",
  "campaign",
  "thread",
  "message",
] as const;

export const PLATFORM_REPORT_STATUSES = ["open", "under_review", "resolved", "dismissed"] as const;

const PlatformReportSchema = new Schema(
  {
    pub_id: pubIdField("rpt"),
    targetType: { type: String, enum: PLATFORM_REPORT_TARGET_TYPES, required: true, index: true },
    targetId: { type: String, required: true, index: true },
    reporterUserId: { type: String, required: true, index: true },
    reason: { type: String, required: true, trim: true, maxlength: 120 },
    details: { type: String, maxlength: 5000 },
    status: { type: String, enum: PLATFORM_REPORT_STATUSES, default: "open", index: true },
    moderatorNote: { type: String, maxlength: 5000 },
    resolvedAt: Date,
    resolvedByUserId: String,
  },
  { timestamps: true},
);

PlatformReportSchema.index({ status: 1, createdAt: -1 });
PlatformReportSchema.index(
  { reporterUserId: 1, targetType: 1, targetId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["open", "under_review"] } },
  },
);

export type PlatformReport = InferSchemaType<typeof PlatformReportSchema> & { _id: Types.ObjectId; pub_id: string };
export const PlatformReportModel = model<PlatformReport>("PlatformReport", PlatformReportSchema);
