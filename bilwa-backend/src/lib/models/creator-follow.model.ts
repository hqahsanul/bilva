import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const CreatorFollowSchema = new Schema(
  {
    pub_id: pubIdField("cfl"),
    followerCreatorId: { type: String, required: true, index: true },
    followingCreatorId: { type: String, required: true, index: true },
  },
  { timestamps: true},
);

CreatorFollowSchema.index({ followerCreatorId: 1, followingCreatorId: 1 }, { unique: true });

export type CreatorFollow = InferSchemaType<typeof CreatorFollowSchema> & { _id: Types.ObjectId; pub_id: string };
export const CreatorFollowModel = model<CreatorFollow>("CreatorFollow", CreatorFollowSchema);
