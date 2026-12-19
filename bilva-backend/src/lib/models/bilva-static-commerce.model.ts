import { Schema, model, type InferSchemaType, type Types } from "mongoose";
import { pubIdField } from "../db/schema.js";

const VaultAccountSchema = new Schema(
  {
    pub_id: pubIdField("vlt"),
    customerId: { type: Schema.Types.ObjectId, ref: "BilvaCustomer", required: true, unique: true },
    balanceGrams: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true, collection: "bilwa_vault_accounts" },
);

const VaultTxnSchema = new Schema(
  {
    pub_id: pubIdField("vtx"),
    customerId: { type: Schema.Types.ObjectId, ref: "BilvaCustomer", required: true, index: true },
    type: { type: String, enum: ["buy", "sell"], required: true },
    grams: { type: Number, required: true, min: 0 },
    ratePerGram: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    gst: { type: Number, required: true, min: 0, default: 0 },
    source: { type: String, default: "static" },
  },
  { timestamps: true, collection: "bilwa_vault_txns" },
);

const RewardSchema = new Schema(
  {
    pub_id: pubIdField("rwd"),
    customerId: { type: Schema.Types.ObjectId, ref: "BilvaCustomer", required: true, unique: true },
    points: { type: Number, required: true, default: 0, min: 0 },
    wallet: { type: Number, required: true, default: 0, min: 0 },
    referralCode: { type: String, required: true, trim: true },
    panMask: { type: String, trim: true, default: "" },
    kycStatus: { type: String, trim: true, default: "Not started" },
  },
  { timestamps: true, collection: "bilwa_rewards" },
);

const GiftCardSchema = new Schema(
  {
    pub_id: pubIdField("gft"),
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    balance: { type: Number, required: true, min: 0 },
    active: { type: Boolean, required: true, default: true },
    redeemedBy: { type: Schema.Types.ObjectId, ref: "BilvaCustomer" },
  },
  { timestamps: true, collection: "bilwa_gift_cards" },
);

const CampaignSchema = new Schema(
  {
    pub_id: pubIdField("cmp"),
    name: { type: String, required: true, trim: true },
    channel: { type: String, enum: ["email", "sms", "whatsapp"], required: true },
    audience: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    status: { type: String, enum: ["Draft", "Sent"], required: true, default: "Draft" },
    sentCount: { type: Number, required: true, default: 0 },
  },
  { timestamps: true, collection: "bilwa_campaigns" },
);

const QuoteSchema = new Schema(
  {
    pub_id: pubIdField("quo"),
    companyName: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    budget: { type: String, trim: true, default: "" },
    products: { type: String, trim: true, default: "" },
    quoteValue: { type: Number, required: true, min: 0, default: 0 },
    status: { type: String, enum: ["Draft", "Sent", "Accepted"], required: true, default: "Draft" },
    note: { type: String, trim: true, default: "" },
    recipients: {
      type: [{ name: String, city: String, pin: String }],
      default: [],
    },
  },
  { timestamps: true, collection: "bilwa_quotes" },
);

const ProductionSchema = new Schema(
  {
    pub_id: pubIdField("job"),
    orderId: { type: String, required: true, unique: true, trim: true },
    customerId: { type: Schema.Types.ObjectId, ref: "BilvaCustomer", required: true },
    presentation: { type: String, required: true, trim: true },
    message: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["Queued", "In production", "Ready", "Packed"],
      required: true,
      default: "Queued",
    },
  },
  { timestamps: true, collection: "bilwa_production_jobs" },
);

const ApprovalSchema = new Schema(
  {
    pub_id: pubIdField("apr"),
    kind: { type: String, enum: ["price", "stock", "refund"], required: true },
    title: { type: String, required: true, trim: true },
    detail: { type: String, trim: true, default: "" },
    status: { type: String, enum: ["Pending", "Approved", "Rejected"], required: true, default: "Pending" },
  },
  { timestamps: true, collection: "bilwa_approvals" },
);

export type VaultAccount = InferSchemaType<typeof VaultAccountSchema> & { _id: Types.ObjectId; pub_id: string };
export type RewardAccount = InferSchemaType<typeof RewardSchema> & { _id: Types.ObjectId; pub_id: string };

export const VaultAccountModel = model("BilvaVaultAccount", VaultAccountSchema);
export const VaultTxnModel = model("BilvaVaultTxn", VaultTxnSchema);
export const RewardModel = model("BilvaReward", RewardSchema);
export const GiftCardModel = model("BilvaGiftCard", GiftCardSchema);
export const CampaignModel = model("BilvaCampaign", CampaignSchema);
export const QuoteModel = model("BilvaQuote", QuoteSchema);
export const ProductionModel = model("BilvaProductionJob", ProductionSchema);
export const ApprovalModel = model("BilvaApproval", ApprovalSchema);
