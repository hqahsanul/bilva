import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const CreatorCollaborationSchema = new Schema(
  {
    pub_id: pubIdField("ccb"),
    fromCreatorId: { type: String, required: true, index: true },
    toCreatorId: { type: String, required: true, index: true },
    message: { type: String, required: true, maxLength: 5000 },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "cancelled"],
      default: "pending",
      index: true,
    },
    respondedAt: Date,
  },
  { timestamps: true},
);

CreatorCollaborationSchema.index(
  { fromCreatorId: 1, toCreatorId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ["pending", "accepted"] } } },
);

export type CreatorCollaboration = InferSchemaType<typeof CreatorCollaborationSchema> & { _id: Types.ObjectId; pub_id: string };
export const CreatorCollaborationModel = model<CreatorCollaboration>(
  "CreatorCollaboration",
  CreatorCollaborationSchema,
);
