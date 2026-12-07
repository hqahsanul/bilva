import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const CommunityGroupSchema = new Schema(
  {
    pub_id: pubIdField("cgr"),
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    visibility: { type: String, enum: ["public", "private"], default: "public", index: true },
    ownerCreatorId: { type: Schema.Types.ObjectId, ref: "Creator", required: true, index: true },
    memberCount: { type: Number, default: 1, min: 0 },
    tags: { type: [String], default: [] },
  },
  { timestamps: true},
);

CommunityGroupSchema.index({ visibility: 1, createdAt: -1 });

export type CommunityGroup = InferSchemaType<typeof CommunityGroupSchema> & { _id: Types.ObjectId; pub_id: string };
export const CommunityGroupModel = model<CommunityGroup>("CommunityGroup", CommunityGroupSchema);

const CommunityGroupMemberSchema = new Schema(
  {
    _id: { type: String, default: () => newId("cgm") },
    groupId: { type: Schema.Types.ObjectId, ref: 'CommunityGroup', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    role: { type: String, enum: ["owner", "member"], default: "member", index: true },
  },
  { timestamps: true},
);

CommunityGroupMemberSchema.index({ groupId: 1, creatorId: 1 }, { unique: true });

export type CommunityGroupMember = InferSchemaType<typeof CommunityGroupMemberSchema> & { _id: Types.ObjectId; pub_id: string };
export const CommunityGroupMemberModel = model<CommunityGroupMember>(
  "CommunityGroupMember",
  CommunityGroupMemberSchema,
);

const CommunityGroupJoinRequestSchema = new Schema(
  {
    _id: { type: String, default: () => newId("cgj") },
    groupId: { type: Schema.Types.ObjectId, ref: 'CommunityGroup', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'Creator', required: true, index: true },
    message: { type: String, maxLength: 2000 },
    status: { type: String, enum: ["pending", "approved", "declined"], default: "pending", index: true },
    reviewedAt: Date,
    reviewedByCreatorId: { type: Schema.Types.ObjectId, ref: "Creator" },
  },
  { timestamps: true},
);

CommunityGroupJoinRequestSchema.index(
  { groupId: 1, creatorId: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } },
);

export type CommunityGroupJoinRequest = InferSchemaType<typeof CommunityGroupJoinRequestSchema> & {
  _id: string;
};
export const CommunityGroupJoinRequestModel = model<CommunityGroupJoinRequest>(
  "CommunityGroupJoinRequest",
  CommunityGroupJoinRequestSchema,
);
