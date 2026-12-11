import { Schema, model, type InferSchemaType, type Types } from "mongoose";

/** One processed event. A Kafka replay of the same event id is a no-op. */
const BilvaInboxSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    kind: { type: String, required: true, trim: true },
    status: { type: String, enum: ["processing", "done"], required: true, default: "processing" },
  },
  { timestamps: true, collection: "bilwa_inbox" },
);

export type BilvaInbox = InferSchemaType<typeof BilvaInboxSchema> & { _id: Types.ObjectId };
export const BilvaInboxModel = model<BilvaInbox>("BilvaInbox", BilvaInboxSchema);
