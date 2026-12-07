import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { Types } from "mongoose";
import { pubIdField } from "../db/schema.js";
import { newId } from "../utils/id.js";

export const LINKME_SUBSCRIPTION_STATUSES = ["trialing", "active", "past_due", "cancelled", "expired"] as const;

const LinkmeSubscriptionSchema = new Schema(
  {
    pub_id: pubIdField("lms"),
    storeId: { type: Schema.Types.ObjectId, ref: 'StorePage', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: LINKME_SUBSCRIPTION_STATUSES, default: "trialing", index: true },
    trialStartedAt: { type: Date, required: true },
    trialEndsAt: { type: Date, required: true },
    currentPeriodEnd: { type: Date },
    /** Country used for billing (display name, e.g. India). */
    billingCountry: { type: String, trim: true, maxlength: 80 },
    /** Snapshot of monthly price in USD at subscribe time. */
    monthlyUSD: { type: Number, default: 5, min: 0 },
    razorpaySubscriptionId: { type: String, index: true, sparse: true },
    razorpayCustomerId: { type: String },
    razorpayPlanId: { type: String },
    cancelledAt: { type: Date },
  },
  { timestamps: true},
);

LinkmeSubscriptionSchema.index({ userId: 1, status: 1 });

export type LinkmeSubscription = InferSchemaType<typeof LinkmeSubscriptionSchema> & { _id: Types.ObjectId; pub_id: string };
export type LinkmeSubscriptionDoc = HydratedDocument<LinkmeSubscription>;
export const LinkmeSubscriptionModel = model<LinkmeSubscription>("LinkmeSubscription", LinkmeSubscriptionSchema);
