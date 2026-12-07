import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const OfferSubSchema = new Schema(
  {
    amountUSD: { type: Number, required: true },
    deliverables: { type: [String], default: [] },
    deadline: Date,
    status: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
  },
  { _id: false },
);

const DeliverySubSchema = new Schema(
  {
    deliverableId: { type: String, required: true },
    deliverableType: { type: String, required: true },
    notes: String,
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  },
  { _id: false },
);

const SponsorshipSubSchema = new Schema(
  {
    requestId: { type: String, required: true, index: true },
    amountUSD: { type: Number, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "cancelled"],
      default: "pending",
    },
  },
  { _id: false },
);

const MessageSchema = new Schema(
  {
    pub_id: pubIdField("msg"),
    threadId: { type: Schema.Types.ObjectId, ref: 'Thread', required: true, index: true },
    fromUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fromRole: { type: String, enum: ["brand", "creator", "system"], required: true },
    type: {
      type: String,
      enum: ["text", "offer", "file", "image", "system", "delivery", "sponsorship"],
      default: "text",
    },
    body: String,
    fileId: { type: Schema.Types.ObjectId, ref: 'File' },
    fileUrl: String,
    fileName: String,
    offer: { type: OfferSubSchema, default: undefined },
    delivery: { type: DeliverySubSchema, default: undefined },
    sponsorship: { type: SponsorshipSubSchema, default: undefined },
    readBy: { type: [String], default: [] },
  },
  { timestamps: true },
);

MessageSchema.index({ threadId: 1, createdAt: -1 });
MessageSchema.index({ fromUserId: 1, createdAt: -1 });

export type Message = InferSchemaType<typeof MessageSchema> & { _id: Types.ObjectId; pub_id: string };
export const MessageModel = model<Message>("Message", MessageSchema);
