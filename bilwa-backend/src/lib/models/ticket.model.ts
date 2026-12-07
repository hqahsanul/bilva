import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

const TicketSchema = new Schema(
  {
    pub_id: pubIdField("tix"),
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    tierId: { type: Schema.Types.ObjectId, ref: 'TicketTier', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ["confirmed", "cancelled"], default: "confirmed", index: true },
    /** Opaque value embedded in QR payload for check-in verification. */
    checkInCode: { type: String, required: true, unique: true, index: true },
    cancelledAt: Date,
    checkedInAt: { type: Date, index: true },
    /** Snapshot of tier `priceCents` at purchase (0 omitted). Used for refunds. */
    pricePaidCents: { type: Number, min: 0 },
    holderFullName: { type: String, trim: true, maxlength: 120 },
    holderAge: { type: Number, min: 0, max: 150 },
    /** Shared across tickets bought in one checkout / wallet debit. */
    purchaseId: { type: String, index: true },
    notes: { type: String, maxlength: 2000 },
    vipTag: { type: Boolean, default: false },
    customAnswers: {
      type: [
        new Schema(
          {
            questionId: { type: String, required: true },
            value: { type: Schema.Types.Mixed, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true},
);

TicketSchema.index({ eventId: 1, status: 1, checkedInAt: 1 });
TicketSchema.index({ tierId: 1, userId: 1 });
TicketSchema.index({ purchaseId: 1, userId: 1, status: 1 });

export type Ticket = InferSchemaType<typeof TicketSchema> & { _id: Types.ObjectId; pub_id: string };
export const TicketModel = model<Ticket>("Ticket", TicketSchema);
