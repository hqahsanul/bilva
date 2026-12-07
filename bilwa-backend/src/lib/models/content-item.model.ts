import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const ContentItemSchema = new Schema(
  {
    pub_id: pubIdField("cnt"),
    creatorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    platform: { type: String, required: true, enum: ["instagram", "youtube", "tiktok", "csv"], default: "csv" },
    platformContentId: { type: String, required: true },
    caption: { type: String, default: "" },
    contentType: { type: String, default: "video" }, // reel, video, carousel, post
    publishedAt: { type: Date, default: Date.now },
    views: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    saves: { type: Number, default: 0 },
    topic: { type: String, default: "" },
    subtopics: { type: [String], default: [] },
  },
  { timestamps: true },
);

ContentItemSchema.index({ creatorId: 1, publishedAt: -1 });
ContentItemSchema.index({ creatorId: 1, platformContentId: 1 }, { unique: true });

export type ContentItem = InferSchemaType<typeof ContentItemSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const ContentItemModel = model<ContentItem>("ContentItem", ContentItemSchema);
