import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const InstagramDmFollowupSchema = new Schema(
  {
    pub_id: pubIdField("igf"),
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    funnelId: { type: String, required: true, index: true },
    instagramUserId: { type: String, required: true, index: true },
    message: { type: String, required: true, maxlength: 1000 },
    sendAt: { type: Date, required: true, index: true },
    sentAt: { type: Date },
    status: { type: String, enum: ["pending", "sent", "failed", "cancelled"], default: "pending", index: true },
    error: { type: String, maxlength: 500 },
  },
  { timestamps: true},
);

export type InstagramDmFollowup = InferSchemaType<typeof InstagramDmFollowupSchema> & { _id: Types.ObjectId; pub_id: string };
export const InstagramDmFollowupModel = model<InstagramDmFollowup>("InstagramDmFollowup", InstagramDmFollowupSchema);
