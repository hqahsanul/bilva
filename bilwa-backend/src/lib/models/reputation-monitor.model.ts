import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const MONITOR_FREQUENCIES = ["realtime", "hourly", "daily", "weekly"] as const;
export type MonitorFrequency = (typeof MONITOR_FREQUENCIES)[number];

export const MONITOR_SOURCES = ["reddit", "news", "youtube", "all"] as const;
export type MonitorSource = (typeof MONITOR_SOURCES)[number];

const ReputationMonitorSchema = new Schema(
  {
    pub_id: pubIdField("rmon"),
    /** The creator who owns this monitor job. */
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    /** Human label for this monitor (e.g. "My Brand Name"). */
    label: { type: String, required: true, trim: true },
    /** Primary keyword / creator username / brand name to monitor. */
    keyword: { type: String, required: true, trim: true },
    /** Additional comma-separated keywords to include in the query. */
    extraKeywords: { type: String, default: "" },
    /** Which sources to query. "all" means reddit + news + youtube. */
    sources: {
      type: [String],
      enum: MONITOR_SOURCES,
      default: ["reddit", "news", "youtube"],
    },
    frequency: {
      type: String,
      enum: MONITOR_FREQUENCIES,
      default: "daily",
    },
    /** UTC ISO timestamp of the last successful scan. */
    lastScannedAt: { type: Date, default: null },
    /** Whether the monitor is paused by the user. */
    paused: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ReputationMonitorSchema.index({ creatorId: 1, keyword: 1 });

export type ReputationMonitor = InferSchemaType<typeof ReputationMonitorSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ReputationMonitorModel = model<ReputationMonitor>(
  "ReputationMonitor",
  ReputationMonitorSchema,
);
