import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const CrmReminderSchema = new Schema(
  {
    pub_id: pubIdField("crmr"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dealId: { type: Schema.Types.ObjectId, ref: "CrmDeal", default: null, index: true },
    title: { type: String, required: true, trim: true },
    text: { type: String, default: "" },
    reminderDate: { type: Date, default: Date.now },
    completed: { type: Boolean, default: false, index: true },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    type: { type: String, enum: ["followup", "invoice", "contract", "general"], default: "general" },
  },
  { timestamps: true }
);

CrmReminderSchema.index({ creatorId: 1, completed: 1, reminderDate: 1 });

export type CrmReminder = InferSchemaType<typeof CrmReminderSchema> & { _id: Types.ObjectId; pub_id: string };
export const CrmReminderModel = model<CrmReminder>("CrmReminder", CrmReminderSchema);
