import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const CLIP_INVITE_STATUSES = ["invited", "accepted", "declined"] as const;

const ClipInvitationSchema = new Schema(
  {
    pub_id: pubIdField("cin"),
    campaignId: { type: Schema.Types.ObjectId, ref: "ClipCampaign", required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: "Creator", required: true, index: true },
    creatorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    hostUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: {
      type: String,
      enum: CLIP_INVITE_STATUSES,
      default: "invited",
      index: true,
    },
    respondedAt: Date,
  },
  { timestamps: true },
);

ClipInvitationSchema.index({ campaignId: 1, creatorId: 1 }, { unique: true });
ClipInvitationSchema.index({ creatorId: 1, status: 1, createdAt: -1 });

export type ClipInvitation = InferSchemaType<typeof ClipInvitationSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ClipInvitationModel = model<ClipInvitation>("ClipInvitation", ClipInvitationSchema);
