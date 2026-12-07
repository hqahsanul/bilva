import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const ProfileViewSchema = new Schema(
  {
    pub_id: pubIdField("pvw"),
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    brandUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    viewedAt: { type: Date, default: () => new Date(), index: true },
    day: { type: String, required: true, index: true }, // YYYY-MM-DD (UTC)
  },
  { timestamps: true},
);

ProfileViewSchema.index({ creatorId: 1, viewedAt: -1 });
ProfileViewSchema.index({ creatorId: 1, brandId: 1, day: 1 }, { unique: true });

export type ProfileView = InferSchemaType<typeof ProfileViewSchema> & { _id: Types.ObjectId; pub_id: string };
export const ProfileViewModel = model<ProfileView>("ProfileView", ProfileViewSchema);

