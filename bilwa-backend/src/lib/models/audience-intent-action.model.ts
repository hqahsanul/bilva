import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { ACTION_STATUSES, ACTION_TYPES } from "../audienceIntent/engine.js";
import { COMMENT_PRIORITIES } from "./content-comment.model.js";

const AudienceIntentActionSchema = new Schema(
  {
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    intentId: { type: Schema.Types.ObjectId, ref: "AudienceIntent", required: true, index: true },
    actionType: { type: String, enum: ACTION_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    priority: { type: String, enum: COMMENT_PRIORITIES, default: "medium" },
    status: { type: String, enum: ACTION_STATUSES, default: "open", index: true },
  },
  { timestamps: true },
);

AudienceIntentActionSchema.index({ intentId: 1, actionType: 1 }, { unique: true });

export type AudienceIntentActionDoc = InferSchemaType<typeof AudienceIntentActionSchema> & {
  _id: Types.ObjectId;
};

export const AudienceIntentActionModel = model("AudienceIntentAction", AudienceIntentActionSchema);
