import { Schema, model, type InferSchemaType, Types } from "mongoose";

const EventTeamMemberSchema = new Schema(
  {
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: ["admin", "scanner", "finance", "marketing"], required: true },
    invitedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

EventTeamMemberSchema.index({ eventId: 1, userId: 1 }, { unique: true });

export type EventTeamMember = InferSchemaType<typeof EventTeamMemberSchema> & { _id: Types.ObjectId };
export const EventTeamMemberModel = model<EventTeamMember>("EventTeamMember", EventTeamMemberSchema);
