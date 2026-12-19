import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

export const BILVA_ORDER_CHANNELS = ["Website", "WhatsApp", "Store", "Corporate"] as const;
export const BILVA_PAYMENT_STATUSES = ["Paid", "Pending", "Failed", "Refunded"] as const;
export const BILVA_FULFILMENT_STATUSES = [
  "New",
  "Packing",
  "Ready to pack",
  "Ready to ship",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
] as const;

const BilvaOrderSchema = new Schema(
  {
    pub_id: pubIdField("ord"),
    orderId: { type: String, required: true, unique: true, trim: true, index: true },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "BilvaCustomer",
      required: true,
      index: true,
    },
    channel: { type: String, enum: BILVA_ORDER_CHANNELS, required: true, index: true },
    paymentStatus: {
      type: String,
      enum: BILVA_PAYMENT_STATUSES,
      required: true,
      default: "Pending",
      index: true,
    },
    fulfilmentStatus: {
      type: String,
      enum: BILVA_FULFILMENT_STATUSES,
      required: true,
      default: "New",
      index: true,
    },
    totalAmount: { type: Number, required: true, min: 0, default: 0 },
    packaging: { type: Number, required: true, min: 0, default: 150 },
    insurance: { type: Number, required: true, min: 0, default: 0 },
    couponCode: { type: String, trim: true, uppercase: true, default: "" },
    discountAmount: { type: Number, min: 0, default: 0 },
    shippingAddress: { type: String, required: true, trim: true, default: "" },
    shippingAddressLines: { type: [String], default: [] },
    pin: { type: String, trim: true, default: "" },
    deliveryNotes: { type: String, trim: true, default: "" },
    checkoutKey: { type: String, unique: true, sparse: true },
    checkoutDigest: String,
    paymentMode: { type: String, enum: ["manual", "simulation"], default: "manual" },
    paymentMethod: String,
    deliveryMode: { type: String, enum: ["manual", "partner"] },
    billingAddress: String,
    sendUpdates: { type: Boolean, default: true },
    recipient: { name: String, email: String, phone: String },
    reservedUntil: { type: Date, index: true },
    stockReserved: Boolean,
    termsAcceptedAt: Date,
    refundReference: String,
    returnRequestedAt: Date,
    paymentTransactionRef: { type: String, trim: true },
    metalLock: { type: Schema.Types.Mixed },
    kyc: { type: Schema.Types.Mixed },
    staffNote: { type: Schema.Types.Mixed },
    courierName: { type: String, trim: true },
    trackingNumber: { type: String, trim: true },
    deliveryStatusUpdatedAt: { type: Date },
    dispatchDate: { type: String, trim: true },
    shippingService: { type: String, trim: true },
    customerNote: { type: String, trim: true },
  },
  { timestamps: true, collection: "bilwa_orders" },
);

BilvaOrderSchema.index(
  { paymentTransactionRef: 1 },
  {
    unique: true,
    partialFilterExpression: { paymentTransactionRef: { $type: "string" }, checkoutKey: { $type: "string" } },
  },
);
export type BilvaOrder = InferSchemaType<typeof BilvaOrderSchema> & {
  _id: Types.ObjectId;
  pub_id: string;
};
export const BilvaOrderModel = model<BilvaOrder>("BilvaOrder", BilvaOrderSchema);
