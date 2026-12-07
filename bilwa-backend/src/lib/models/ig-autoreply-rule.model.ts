import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const IG_MATCH_TYPES = ["contains", "exact"] as const;

/**
 * Instagram keyword auto-reply rule. When a comment matches `keyword`, the
 * connected automation sends `responseMessage` (optionally with `linkUrl`).
 * Actual delivery requires connecting an Instagram account via the Meta Graph
 * API; this model stores the rule config and powers the simulator/preview.
 */
const IgAutoReplyRuleSchema = new Schema(
  {
    pub_id: pubIdField("igr"),
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    keyword: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
    matchType: { type: String, enum: IG_MATCH_TYPES, default: "contains" },
    responseMessage: { type: String, required: true, maxlength: 1000 },
    linkUrl: { type: String, trim: true },
    commentReplyMessage: { type: String, maxlength: 1000 },
    active: { type: Boolean, default: true },
    triggered: { type: Number, default: 0 },
  },
  { timestamps: true},
);

IgAutoReplyRuleSchema.index({ userId: 1, createdAt: -1 });

export type IgAutoReplyRule = InferSchemaType<typeof IgAutoReplyRuleSchema> & { _id: Types.ObjectId; pub_id: string };
export const IgAutoReplyRuleModel = model<IgAutoReplyRule>("IgAutoReplyRule", IgAutoReplyRuleSchema);
