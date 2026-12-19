import { ApiError } from "../errors/index.js";
import { BilvaCustomerModel, BilvaMetalRateModel } from "../models/index.js";
import {
  ApprovalModel,
  CampaignModel,
  GiftCardModel,
  ProductionModel,
  QuoteModel,
  RewardModel,
  VaultAccountModel,
  VaultTxnModel,
} from "../models/bilva-static-commerce.model.js";
import { roundMoney } from "./product-pricing.js";

const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const STATIC_BUY_RATE = 12234;
const STATIC_SPREAD = 0.98;

export const STATIC_COURIERS = [
  { id: "bluedart", name: "BlueDart", insured: true, note: "Static partner. No live booking." },
  { id: "delhivery", name: "Delhivery", insured: true, note: "Static partner. No live booking." },
  { id: "dtdc", name: "DTDC", insured: false, note: "Static partner for non-bullion parcels." },
];

export const STATIC_INSIGHTS = [
  {
    id: "rate",
    title: "Gold rate is using the sample feed",
    detail: "No live provider is connected. Checkout still prices from the stored sample rate.",
    confidence: "High",
  },
  {
    id: "stock",
    title: "Review low-stock coins before the weekend",
    detail: "Sample insight. Open Inventory to confirm quantities.",
    confidence: "Medium",
  },
  {
    id: "cart",
    title: "Abandoned-cart reminder is ready to send",
    detail: "Campaigns can be marked sent without calling email, SMS, or WhatsApp.",
    confidence: "Medium",
  },
];

async function goldBuyRate() {
  const row = await BilvaMetalRateModel.findOne({ metal: "Gold" }).sort({ ratePerGram: -1 }).lean();
  return row?.ratePerGram && row.ratePerGram > 0 ? row.ratePerGram : STATIC_BUY_RATE;
}

export async function ensureVault(customerId: unknown) {
  return VaultAccountModel.findOneAndUpdate(
    { customerId },
    { $setOnInsert: { customerId, balanceGrams: 0 } },
    { upsert: true, new: true },
  );
}

export async function ensureRewards(customerId: unknown) {
  const existing = await RewardModel.findOne({ customerId });
  if (existing) return existing;
  const customer = await BilvaCustomerModel.findById(customerId).select("pub_id").lean();
  const tail = (customer?.pub_id || "BILVA").replace(/\W/g, "").slice(-4).toUpperCase();
  return RewardModel.create({ customerId, points: 0, wallet: 0, referralCode: "BILVA" + tail });
}

export async function awardPurchasePoints(customerId: unknown, total: number) {
  const points = Math.floor(total / 100);
  if (points <= 0) return;
  await ensureRewards(customerId);
  await RewardModel.updateOne({ customerId }, { $inc: { points } });
}

export async function vaultSnapshot(customerId: unknown) {
  const [account, txns, buyRate] = await Promise.all([
    ensureVault(customerId),
    VaultTxnModel.find({ customerId }).sort({ createdAt: -1 }).limit(20).lean(),
    goldBuyRate(),
  ]);
  return {
    balanceGrams: roundMoney(account.balanceGrams * 1000) / 1000,
    buyRate,
    sellRate: roundMoney(buyRate * STATIC_SPREAD),
    spread: "2% static",
    partner: "Sample vault partner",
    purity: "24K (999)",
    disclosure:
      "Digital gold here is a sample ledger. It is not a live vault, and it is not a SEBI or RBI protected product.",
    transactions: txns.map((txn) => ({
      id: txn.pub_id,
      type: txn.type,
      grams: txn.grams,
      ratePerGram: txn.ratePerGram,
      amount: txn.amount,
      gst: txn.gst,
      createdAt: txn.createdAt,
    })),
  };
}

export async function buyVaultGold(customerId: unknown, amount: number) {
  if (!(amount >= 100)) throw ApiError.badRequest("Buy at least ₹100.");
  const buyRate = await goldBuyRate();
  const gst = roundMoney(amount - amount / 1.03);
  const metalValue = roundMoney(amount - gst);
  const grams = roundMoney((metalValue / buyRate) * 1000) / 1000;
  await ensureVault(customerId);
  await VaultAccountModel.updateOne({ customerId }, { $inc: { balanceGrams: grams } });
  await VaultTxnModel.create({
    customerId,
    type: "buy",
    grams,
    ratePerGram: buyRate,
    amount,
    gst,
    source: "static",
  });
  return vaultSnapshot(customerId);
}

export async function sellVaultGold(customerId: unknown, grams: number) {
  if (!(grams > 0)) throw ApiError.badRequest("Enter grams to sell.");
  const account = await ensureVault(customerId);
  if (account.balanceGrams + 0.0001 < grams) throw ApiError.badRequest("That is more gold than the vault balance.");
  const sellRate = roundMoney((await goldBuyRate()) * STATIC_SPREAD);
  const amount = roundMoney(grams * sellRate);
  await VaultAccountModel.updateOne({ customerId }, { $inc: { balanceGrams: -grams } });
  await ensureRewards(customerId);
  await RewardModel.updateOne({ customerId }, { $inc: { wallet: amount } });
  await VaultTxnModel.create({
    customerId,
    type: "sell",
    grams,
    ratePerGram: sellRate,
    amount,
    gst: 0,
    source: "static",
  });
  return vaultSnapshot(customerId);
}

export async function rewardSnapshot(customerId: unknown) {
  const account = await ensureRewards(customerId);
  return {
    points: account.points,
    wallet: account.wallet,
    referralCode: account.referralCode,
    panMask: account.panMask || "",
    kycStatus: account.kycStatus,
    pointRule: "1 point per ₹100 on a paid order (sample rule).",
  };
}

export async function verifyPanStatic(customerId: unknown, pan: string) {
  const value = pan.trim().toUpperCase();
  if (!PAN.test(value)) throw ApiError.badRequest("Enter a valid PAN.");
  const account = await ensureRewards(customerId);
  account.panMask = value.slice(0, 2) + "****" + value.slice(-2);
  account.kycStatus = "Verified (static)";
  await account.save();
  return rewardSnapshot(customerId);
}

export async function redeemGiftCard(customerId: unknown, code: string) {
  const card = await GiftCardModel.findOne({ code: code.trim().toUpperCase(), active: true, redeemedBy: { $exists: false } });
  if (!card) throw ApiError.badRequest("That gift card is not available.");
  card.redeemedBy = customerId as never;
  card.active = false;
  await card.save();
  await ensureRewards(customerId);
  await RewardModel.updateOne({ customerId }, { $inc: { wallet: card.balance } });
  return rewardSnapshot(customerId);
}

export async function ensureProductionJob(input: { orderId: string; customerId: unknown; note: string }) {
  const [presentationLine, ...rest] = input.note.split("\n");
  const presentation = presentationLine.replace(/^Gift presentation:\s*/i, "").trim() || "Gift presentation";
  await ProductionModel.updateOne(
    { orderId: input.orderId },
    {
      $setOnInsert: {
        orderId: input.orderId,
        customerId: input.customerId,
        presentation,
        message: rest.join("\n").trim(),
        status: "Queued",
      },
    },
    { upsert: true },
  );
}

export function serviceability(pin: string) {
  if (!/^[1-9]\d{5}$/.test(pin)) throw ApiError.badRequest("Enter a 6-digit PIN.");
  if (pin === "560001") {
    return { pin, serviceable: false, courier: null, eta: null, insured: false, source: "static" };
  }
  return {
    pin,
    serviceable: true,
    courier: "BlueDart",
    eta: "3–5 days",
    insured: true,
    source: "static",
  };
}

export { ApprovalModel, CampaignModel, GiftCardModel, ProductionModel, QuoteModel, RewardModel, VaultAccountModel, VaultTxnModel };
