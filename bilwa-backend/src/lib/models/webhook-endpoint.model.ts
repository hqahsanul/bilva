import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const WebhookEndpointSchema = new Schema(
  {
    pub_id: pubIdField("whk"),
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", index: true, sparse: true },
    url: { type: String, required: true, trim: true, maxlength: 2048 },
    /** HMAC secret for signing payloads. */
    secret: { type: String, required: true },
    /** Which event types to listen for. Empty = all. */
    events: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    description: { type: String, maxlength: 500 },
  },
  { timestamps: true },
);

WebhookEndpointSchema.index({ userId: 1, active: 1 });

export type WebhookEndpoint = InferSchemaType<typeof WebhookEndpointSchema> & { _id: Types.ObjectId; pub_id: string };
export const WebhookEndpointModel = model<WebhookEndpoint>("WebhookEndpoint", WebhookEndpointSchema);
