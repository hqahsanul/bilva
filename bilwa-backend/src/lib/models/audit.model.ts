import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const AuditEventSchema = new Schema(
  {
    pub_id: pubIdField("aud"),
    actorUserId: String,
    actorRole: String,
    action: { type: String, required: true, index: true },
    targetType: { type: String, index: true },
    targetId: { type: String, index: true },
    requestId: String,
    meta: Schema.Types.Mixed,
  },
  { timestamps: true},
);

AuditEventSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
AuditEventSchema.index({ action: 1, createdAt: -1 });

export type AuditEvent = InferSchemaType<typeof AuditEventSchema> & { _id: Types.ObjectId; pub_id: string };
export const AuditEventModel = model<AuditEvent>("AuditEvent", AuditEventSchema);
