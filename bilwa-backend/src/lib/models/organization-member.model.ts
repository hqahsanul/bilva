import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const ORG_ROLES = ["owner", "admin", "finance", "marketing", "scanner", "member"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

const OrganizationMemberSchema = new Schema(
  {
    pub_id: pubIdField("orm"),
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: ORG_ROLES, required: true, default: "member" },
    invitedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    /** Custom permissions beyond the role's defaults. */
    customPermissions: { type: [String], default: [] },
  },
  { timestamps: true },
);

OrganizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export type OrganizationMember = InferSchemaType<typeof OrganizationMemberSchema> & { _id: Types.ObjectId; pub_id: string };
export const OrganizationMemberModel = model<OrganizationMember>("OrganizationMember", OrganizationMemberSchema);
