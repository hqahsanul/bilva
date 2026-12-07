import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const WebhookDeliverySchema = new Schema(
  {
    pub_id: pubIdField("whd"),
    endpointId: { type: Schema.Types.ObjectId, ref: "WebhookEndpoint", required: true, index: true },
    eventType: { type: String, required: true, index: true },
    payload: Schema.Types.Mixed,
    /** HTTP status code from the receiver. */
    responseStatus: Number,
    responseBody: { type: String, maxlength: 10000 },
    /** Delivery attempt count (retries). */
    attempt: { type: Number, default: 1 },
    status: { type: String, enum: ["pending", "success", "failed"], default: "pending", index: true },
    deliveredAt: Date,
    nextRetryAt: Date,
  },
  { timestamps: true },
);

WebhookDeliverySchema.index({ endpointId: 1, createdAt: -1 });
WebhookDeliverySchema.index({ status: 1, nextRetryAt: 1 });

export type WebhookDelivery = InferSchemaType<typeof WebhookDeliverySchema> & { _id: Types.ObjectId; pub_id: string };
export const WebhookDeliveryModel = model<WebhookDelivery>("WebhookDelivery", WebhookDeliverySchema);
