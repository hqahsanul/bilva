import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const AudienceIntentIdeaSchema = new Schema(
  {
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    intentId: { type: Schema.Types.ObjectId, ref: "AudienceIntent", required: true, index: true },
    ideaType: { type: String, default: "content", trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    hook: { type: String, default: "" },
    format: { type: String, default: "" },
    platform: { type: String, default: "youtube" },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

AudienceIntentIdeaSchema.index({ intentId: 1, title: 1 }, { unique: true });

export type AudienceIntentIdeaDoc = InferSchemaType<typeof AudienceIntentIdeaSchema> & {
  _id: Types.ObjectId;
};

export const AudienceIntentIdeaModel = model("AudienceIntentIdea", AudienceIntentIdeaSchema);
