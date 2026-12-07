import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const InstagramConnectionSchema = new Schema(
  {
    pub_id: pubIdField("igc"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', index: true },
    facebookPageId: { type: String, required: true },
    instagramAccountId: { type: String, required: true, unique: true, index: true },
    instagramUsername: { type: String, trim: true, maxlength: 80 },
    pageAccessToken: { type: String, required: true },
    userAccessToken: { type: String },
    tokenExpiresAt: { type: Date },
    webhookSubscribed: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    connectedVia: { type: String, enum: ["oauth", "env"], default: "oauth" },
  },
  { timestamps: true},
);

export type InstagramConnection = InferSchemaType<typeof InstagramConnectionSchema> & { _id: Types.ObjectId; pub_id: string };
export type InstagramConnectionDoc = HydratedDocument<InstagramConnection>;
export const InstagramConnectionModel = model<InstagramConnection>("InstagramConnection", InstagramConnectionSchema);
