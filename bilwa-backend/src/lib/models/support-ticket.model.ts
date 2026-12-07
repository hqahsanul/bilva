import { Schema, model, type InferSchemaType, Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const TICKET_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
export const TICKET_PRIORITIES = ["low", "medium", "high"] as const;

const ChatMessageSchema = new Schema(
  {
    role: { type: String, enum: ["user", "assistant", "system"], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const SupportTicketSchema = new Schema(
  {
    pub_id: pubIdField("spt"),
    ticketNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, index: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, maxlength: 5000 },
    status: { type: String, enum: TICKET_STATUSES, default: "open", index: true },
    priority: { type: String, enum: TICKET_PRIORITIES, default: "medium", index: true },
    chatHistory: { type: [ChatMessageSchema], default: [] },
    source: { type: String, default: "ai_chat" },
  },
  { timestamps: true }
);

SupportTicketSchema.index({ createdAt: -1 });

export type SupportTicket = InferSchemaType<typeof SupportTicketSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};

export const SupportTicketModel = model<SupportTicket>("SupportTicket", SupportTicketSchema);
