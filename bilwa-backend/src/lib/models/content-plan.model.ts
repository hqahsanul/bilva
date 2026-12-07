import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const VideoStepSchema = new Schema(
  {
    step: { type: Number, required: true },
    title: { type: String, required: true },
    format: { type: String, default: "Reel / Short" },
    hook: { type: String, default: "" },
    concept: { type: String, default: "" },
    targetAudienceIntent: { type: String, default: "" },
  },
  { _id: false },
);

const ContentPlanSchema = new Schema(
  {
    pub_id: pubIdField("cpl"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    gapId: { type: Schema.Types.ObjectId, ref: "ContentGap", required: true, index: true },
    gapTitle: { type: String, required: true },
    topic: { type: String, required: true },
    summary: { type: String, default: "" },
    preferredFormat: { type: String, default: "Reel / Short" },
    videos: { type: [VideoStepSchema], default: [] },
  },
  { timestamps: true },
);

ContentPlanSchema.index({ creatorId: 1, gapId: 1 });

export type ContentPlan = InferSchemaType<typeof ContentPlanSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ContentPlanModel = model<ContentPlan>("ContentPlan", ContentPlanSchema);
