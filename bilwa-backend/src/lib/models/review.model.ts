import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const ReviewSchema = new Schema(
  {
    pub_id: pubIdField("rev"),
    subject: { type: String, enum: ["creator", "brand", "campaign"], required: true, index: true },
    subjectId: { type: String, required: true, index: true },
    fromUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fromRole: { type: String, enum: ["brand", "creator"], required: true },
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', index: true, sparse: true },
    /**
     * When false, the review is withheld from public lists until the reciprocal
     * campaign review exists (brand → creator first, then creator → brand).
     */
    published: { type: Boolean, default: true },
    scoreOverall: { type: Number, required: true, min: 1, max: 5 },
    scores: [{ label: String, value: Number }],
    quote: String,
  },
  { timestamps: true},
);

ReviewSchema.index({ subject: 1, subjectId: 1, createdAt: -1 });
ReviewSchema.index({ fromUserId: 1, subjectId: 1, campaignId: 1 }, { unique: true, sparse: true });

export type Review = InferSchemaType<typeof ReviewSchema> & { _id: Types.ObjectId; pub_id: string };
export const ReviewModel = model<Review>("Review", ReviewSchema);
