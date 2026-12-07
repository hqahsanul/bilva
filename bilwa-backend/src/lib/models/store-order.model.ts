import { Schema, model, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";
import { ShippingAddressSchema } from "./shopper-address.model.js";

export const STORE_ORDER_STATUSES = ["paid", "escrowed", "fulfilled", "refunded"] as const;
/** Seller-controlled shipping/fulfillment progress, independent of payment status. */
export const STORE_FULFILLMENT_STATUSES = ["processing", "shipped", "delivered", "cancelled"] as const;

const StoreOrderSchema = new Schema(
  {
    pub_id: pubIdField("sor"),
    productId: { type: Schema.Types.ObjectId, ref: 'StoreProduct', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    sellerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    buyerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    productTitle: { type: String, required: true },
    amountUSD: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 1, min: 1 },
    /** Selected physical variant options, snapshotted at purchase time. */
    selectedColor: { type: String },
    selectedSize: { type: String },
    status: { type: String, enum: STORE_ORDER_STATUSES, default: "paid", index: true },
    fulfillmentStatus: { type: String, enum: STORE_FULFILLMENT_STATUSES, default: "processing", index: true },
    shippingAddress: ShippingAddressSchema,
    /** Snapshot of the deliverable at purchase time (digital). */
    fileUrl: String,
    fileName: String,
    downloadToken: { type: String, default: () => newId("dlt") },
  },
  { timestamps: true},
);

StoreOrderSchema.index({ buyerUserId: 1, createdAt: -1 });
StoreOrderSchema.index({ sellerUserId: 1, createdAt: -1 });

export type StoreOrder = InferSchemaType<typeof StoreOrderSchema> & { _id: Types.ObjectId; pub_id: string };
export const StoreOrderModel = model<StoreOrder>("StoreOrder", StoreOrderSchema);
