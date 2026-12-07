import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField, refField } from "../db/schema.js";

const PortfolioWorkMediaSchema = new Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ["image", "video"], required: true },
  },
  { _id: false }
);

const PortfolioWorkSchema = new Schema(
  {
    pub_id: pubIdField("pfw"),
    creatorId: refField("Creator", { required: true, index: true }),
    creatorUserId: refField("User", { required: true, index: true }),
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 5000, default: "" },
    link: { type: String, trim: true },
    platform: {
      type: String,
      enum: ["instagram", "tiktok", "youtube", "x", "other"],
      default: "other",
      index: true,
    },
    metrics: {
      likes: { type: Number, default: 0 },
      comments: { type: Number, default: 0 },
      views: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
      fetchedAt: Date,
    },
    media: { type: [PortfolioWorkMediaSchema], default: [] },
    isBilwaWork: { type: Boolean, default: false, index: true },
    verificationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    verificationNotes: { type: String, maxlength: 2000 },
    verifiedAt: Date,
    reviewedBy: { type: String },
  },
  { timestamps: true }
);

PortfolioWorkSchema.index({ creatorId: 1, verificationStatus: 1 });
PortfolioWorkSchema.index({ createdAt: -1 });

export type PortfolioWork = InferSchemaType<typeof PortfolioWorkSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};

export const PortfolioWorkModel = model<PortfolioWork>("PortfolioWork", PortfolioWorkSchema);
