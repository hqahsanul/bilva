import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const StoreDmFunnelSchema = new Schema(
  {
    pub_id: pubIdField("sdf"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    name: { type: String, required: true, maxlength: 160 },
    keyword: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
    entryMessage: { type: String, required: true, maxlength: 1000 },
    linkUrl: { type: String, trim: true },
    collectEmail: { type: Boolean, default: true },
    followUpMessage: { type: String, maxlength: 1000 },
    followUpDelayHours: { type: Number, default: 24, min: 1, max: 720 },
    commentReplyMessage: { type: String, maxlength: 1000 },
    active: { type: Boolean, default: true },
    stats: {
      comments: { type: Number, default: 0 },
      dmsSent: { type: Number, default: 0 },
      linkClicks: { type: Number, default: 0 },
      emailsCollected: { type: Number, default: 0 },
      followUpsSent: { type: Number, default: 0 },
    },
  },
  { timestamps: true},
);

StoreDmFunnelSchema.index({ userId: 1, keyword: 1 });

export type StoreDmFunnel = InferSchemaType<typeof StoreDmFunnelSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreDmFunnelModel = model<StoreDmFunnel>("StoreDmFunnel", StoreDmFunnelSchema);
