import { Schema, model, type InferSchemaType, type Types } from "mongoose";

const AudienceIntentEvidenceSchema = new Schema(
  {
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    intentId: { type: Schema.Types.ObjectId, ref: "AudienceIntent", required: true, index: true },
    commentId: { type: Schema.Types.ObjectId, ref: "ContentComment", required: true, index: true },
    clusterId: { type: Schema.Types.ObjectId, ref: "CommentCluster", default: null },
    relevanceScore: { type: Number, default: 1, min: 0, max: 1 },
  },
  { timestamps: true },
);

AudienceIntentEvidenceSchema.index({ intentId: 1, commentId: 1 }, { unique: true });

export type AudienceIntentEvidenceDoc = InferSchemaType<typeof AudienceIntentEvidenceSchema> & {
  _id: Types.ObjectId;
};

export const AudienceIntentEvidenceModel = model("AudienceIntentEvidence", AudienceIntentEvidenceSchema);
