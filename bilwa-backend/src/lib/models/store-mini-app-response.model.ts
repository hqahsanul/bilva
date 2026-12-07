import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";
import { STORE_MINI_APP_TYPES } from "./store-mini-app.model.js";

export const MINI_APP_RESPONSE_KINDS = ["vote", "rsvp", "remind", "tip", "other"] as const;

const StoreMiniAppResponseSchema = new Schema(
  {
    pub_id: pubIdField("mar"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    miniAppId: { type: Schema.Types.ObjectId, ref: 'StoreMiniApp', required: true, index: true },
    miniAppType: { type: String, enum: STORE_MINI_APP_TYPES, required: true },
    kind: { type: String, enum: MINI_APP_RESPONSE_KINDS, required: true },
    optionId: { type: String },
    optionLabel: { type: String, maxlength: 160 },
    email: { type: String, trim: true, lowercase: true, maxlength: 200 },
    name: { type: String, trim: true, maxlength: 160 },
    valueUSD: { type: Number },
    visitorUserId: { type: String, index: true },
    referenceId: { type: String },
    clientIp: { type: String, maxlength: 64 },
    deviceFingerprint: { type: String, maxlength: 128 },
    device: { type: String, enum: ["mobile", "tablet", "desktop"] },
  },
  { timestamps: true},
);

StoreMiniAppResponseSchema.index({ miniAppId: 1, createdAt: -1 });
StoreMiniAppResponseSchema.index({ storeId: 1, createdAt: -1 });
StoreMiniAppResponseSchema.index({ miniAppId: 1, deviceFingerprint: 1 });
StoreMiniAppResponseSchema.index({ miniAppId: 1, clientIp: 1 });
StoreMiniAppResponseSchema.index({ miniAppId: 1, visitorUserId: 1 });

export type StoreMiniAppResponse = InferSchemaType<typeof StoreMiniAppResponseSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreMiniAppResponseModel = model<StoreMiniAppResponse>(
  "StoreMiniAppResponse",
  StoreMiniAppResponseSchema,
);
