import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const DISPUTE_SUBJECT_TYPES = ["campaign", "event"] as const;
export const DISPUTE_STATUSES = ["open", "under_review", "resolved", "closed"] as const;

const DisputeSchema = new Schema(
  {
    pub_id: pubIdField("dsp"),
    subjectType: { type: String, enum: DISPUTE_SUBJECT_TYPES, required: true, index: true },
    subjectId: { type: String, required: true, index: true },
    relatedId: { type: String, index: true },
    openedByUserId: { type: String, required: true, index: true },
    againstUserId: { type: String, index: true },
    reason: { type: String, required: true, trim: true, maxlength: 120 },
    details: { type: String, maxlength: 5000 },
    status: { type: String, enum: DISPUTE_STATUSES, default: "open", index: true },
    resolutionNote: { type: String, maxlength: 5000 },
    resolvedAt: Date,
    resolvedByUserId: String,
  },
  { timestamps: true},
);

DisputeSchema.index({ status: 1, createdAt: -1 });
DisputeSchema.index(
  { openedByUserId: 1, subjectType: 1, subjectId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["open", "under_review"] } },
  },
);

export type Dispute = InferSchemaType<typeof DisputeSchema> & { _id: Types.ObjectId; pub_id: string };
export const DisputeModel = model<Dispute>("Dispute", DisputeSchema);
