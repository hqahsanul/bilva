import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const ALERT_RULES = [
  "mention_spike",
  "negative_threshold",
  "verified_mention",
  "news_mention",
  "high_influence",
] as const;
export type AlertRule = (typeof ALERT_RULES)[number];

export const ALERT_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

const ReputationAlertSchema = new Schema(
  {
    pub_id: pubIdField("ralt"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    monitorId: {
      type: Schema.Types.ObjectId,
      ref: "ReputationMonitor",
      required: true,
      index: true,
    },
    /** Which mention triggered this alert (optional). */
    mentionId: { type: Schema.Types.ObjectId, ref: "ReputationMention", default: null },
    rule: { type: String, enum: ALERT_RULES, required: true },
    severity: { type: String, enum: ALERT_SEVERITIES, default: "medium" },
    /** Human-readable description of why the alert fired. */
    message: { type: String, required: true },
    /** Extra data (e.g. spike count, mention URL). */
    meta: { type: Schema.Types.Mixed, default: {} },
    /** "open" = not yet actioned, "dismissed" = creator reviewed it. */
    status: {
      type: String,
      enum: ["open", "dismissed"],
      default: "open",
      index: true,
    },
    triggeredAt: { type: Date, default: () => new Date(), index: true },
  },
  { timestamps: true },
);

ReputationAlertSchema.index({ monitorId: 1, triggeredAt: -1 });
ReputationAlertSchema.index({ creatorId: 1, status: 1, triggeredAt: -1 });

export type ReputationAlert = InferSchemaType<typeof ReputationAlertSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ReputationAlertModel = model<ReputationAlert>(
  "ReputationAlert",
  ReputationAlertSchema,
);
