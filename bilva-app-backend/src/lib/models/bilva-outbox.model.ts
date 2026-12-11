import { Schema, model, type InferSchemaType, type Types } from "mongoose";

/**
 * Written in the same request as the business change.
 * A dispatcher copies each row to Kafka, then stamps the ack time.
 * The row stays until Kafka has confirmed, so a crash cannot drop the event.
 */
const BilvaOutboxSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, trim: true },
    kind: {
      type: String,
      enum: ["order", "metal-rate", "content"],
      required: true,
    },
    aggregateId: { type: String, required: true, trim: true },
    kafkaTopic: { type: String, required: true, trim: true },
    payload: { type: Schema.Types.Mixed, required: true },
    attempts: { type: Number, required: true, default: 0 },
    lastError: { type: String, default: "" },
    kafkaPublishedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: "bilwa_outbox" },
);

BilvaOutboxSchema.index({ kafkaPublishedAt: 1, createdAt: 1 });

export type BilvaOutbox = InferSchemaType<typeof BilvaOutboxSchema> & { _id: Types.ObjectId };
export const BilvaOutboxModel = model<BilvaOutbox>("BilvaOutbox", BilvaOutboxSchema);
