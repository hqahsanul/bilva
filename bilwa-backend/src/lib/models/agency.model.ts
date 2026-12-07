import { Schema, model, type InferSchemaType, type HydratedDocument } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const AgencySchema = new Schema(
  {
    pub_id: pubIdField("agy"),
    name: { type: String, required: true, trim: true },
    contactEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    contactName: { type: String, trim: true },
    /** Negotiated platform commission on campaign payouts (0–100). */
    commissionPercent: { type: Number, required: true, min: 0, max: 100 },
    notes: { type: String, maxlength: 8000 },
    status: {
      type: String,
      enum: ["invited", "active", "suspended"],
      default: "invited",
      index: true,
    },
    /** Brand operator account once invite is accepted or admin creates immediately. */
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true, sparse: true },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand', index: true, sparse: true },
    inviteTokenHash: { type: String, index: true, sparse: true },
    inviteExpiresAt: { type: Date },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    activatedAt: { type: Date },
  },
  { timestamps: true},
);

AgencySchema.index({ name: "text", contactEmail: "text" });

export type Agency = InferSchemaType<typeof AgencySchema> & { _id: Types.ObjectId; pub_id: string };
export type AgencyDoc = HydratedDocument<Agency>;
export const AgencyModel = model<Agency>("Agency", AgencySchema);
