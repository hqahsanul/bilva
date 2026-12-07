import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const InstagramConversationSchema = new Schema(
  {
    pub_id: pubIdField("igv"),
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    funnelId: { type: String, index: true },
    instagramUserId: { type: String, required: true, index: true },
    commentId: { type: String },
    awaitingEmail: { type: Boolean, default: false },
    emailCollected: { type: Boolean, default: false },
    lastInboundAt: { type: Date },
  },
  { timestamps: true},
);

InstagramConversationSchema.index({ ownerUserId: 1, instagramUserId: 1 }, { unique: true });

export type InstagramConversation = InferSchemaType<typeof InstagramConversationSchema> & { _id: Types.ObjectId; pub_id: string };
export const InstagramConversationModel = model<InstagramConversation>(
  "InstagramConversation",
  InstagramConversationSchema,
);
