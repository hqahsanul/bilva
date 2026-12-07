import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const InvitationSchema = new Schema(
  {
    pub_id: pubIdField("inv"),
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    status: {
      type: String,
      enum: ["invited", "applied", "accepted", "hired", "declined"],
      default: "invited",
      index: true,
    },
    match: { type: Number, default: 80 },
    pitch: String,
    respondedAt: Date,
    hiredAt: Date,
  },
  { timestamps: true},
);

InvitationSchema.index({ campaignId: 1, creatorId: 1 }, { unique: true });
InvitationSchema.index({ campaignId: 1, status: 1, createdAt: -1 });
InvitationSchema.index({ creatorId: 1, status: 1, createdAt: -1 });

export type Invitation = InferSchemaType<typeof InvitationSchema> & { _id: Types.ObjectId; pub_id: string };
export const InvitationModel = model<Invitation>("Invitation", InvitationSchema);
