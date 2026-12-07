import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const TicketTierSchema = new Schema(
  {
    pub_id: pubIdField("ttr"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    /** 0 = free tier (MVP paid flow not wired yet). */
    priceCents: { type: Number, required: true, default: 0, min: 0, index: true },
    quantityTotal: { type: Number, required: true, min: 1 },
    sortOrder: { type: Number, default: 0, index: true },
    isActive: { type: Boolean, default: true, index: true },
    tierKind: { type: String, enum: ["standard", "vip", "early_bird", "student", "group"], default: "standard", index: true },
    salesStartAt: Date,
    salesEndAt: Date,
    minPerOrder: { type: Number, default: 1, min: 1 },
    maxPerOrder: { type: Number, default: 10, min: 1 },
    visibility: { type: String, enum: ["public", "hidden"], default: "public", index: true },
    accessCode: { type: String, default: "", trim: true },
  },
  { timestamps: true},
);

TicketTierSchema.index({ eventId: 1, sortOrder: 1 });

export type TicketTier = InferSchemaType<typeof TicketTierSchema> & { _id: Types.ObjectId; pub_id: string };
export const TicketTierModel = model<TicketTier>("TicketTier", TicketTierSchema);
