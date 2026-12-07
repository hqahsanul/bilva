import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const STORE_BOOKING_STATUSES = ["requested", "confirmed", "declined", "cancelled"] as const;
export const STORE_BOOKING_PAYMENT_STATUSES = ["none", "held", "released", "refunded"] as const;

const StoreBookingSchema = new Schema(
  {
    pub_id: pubIdField("bkg"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    buyerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    serviceId: { type: String },
    serviceTitle: { type: String, required: true },
    durationMin: { type: Number, default: 30 },
    priceUSD: { type: Number, default: 0 },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
    requestedAt: { type: Date, required: true },
    note: { type: String, maxlength: 2000 },
    status: { type: String, enum: STORE_BOOKING_STATUSES, default: "requested", index: true },
    paymentStatus: {
      type: String,
      enum: STORE_BOOKING_PAYMENT_STATUSES,
      default: "none",
      index: true,
    },
  },
  { timestamps: true},
);

StoreBookingSchema.index({ ownerUserId: 1, createdAt: -1 });
StoreBookingSchema.index({ buyerUserId: 1, createdAt: -1 });

export type StoreBooking = InferSchemaType<typeof StoreBookingSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreBookingModel = model<StoreBooking>("StoreBooking", StoreBookingSchema);
