import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";
import { CLIP_PLATFORMS } from "./clip-campaign.model.js";

export const CLIP_SUBMISSION_STATUSES = ["pending", "approved", "rejected"] as const;

const ClipSubmissionSchema = new Schema(
  {
    pub_id: pubIdField("cls"),
    campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    creatorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    postUrl: { type: String, required: true, trim: true },
    platform: { type: String, enum: CLIP_PLATFORMS, required: true },
    caption: { type: String, maxlength: 2000 },
    reportedViews: { type: Number, default: 0, min: 0 },
    verifiedViews: { type: Number, min: 0 },
    status: {
      type: String,
      enum: CLIP_SUBMISSION_STATUSES,
      default: "pending",
      index: true,
    },
    earnedUSD: { type: Number, default: 0, min: 0 },
    reviewedAt: Date,
    reviewerUserId: String,
    rejectionReason: String,
  },
  { timestamps: true},
);

// One clip submission per creator per campaign.
ClipSubmissionSchema.index({ campaignId: 1, creatorId: 1 }, { unique: true });
ClipSubmissionSchema.index({ campaignId: 1, status: 1, createdAt: -1 });

export type ClipSubmission = InferSchemaType<typeof ClipSubmissionSchema> & { _id: Types.ObjectId; pub_id: string };
export const ClipSubmissionModel = model<ClipSubmission>("ClipSubmission", ClipSubmissionSchema);
