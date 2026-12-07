import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { TransactionModel } from "../models/transaction.model.js";
import { WalletModel } from "../models/wallet.model.js";

export async function ensureBrandWallet(userId: Types.ObjectId) {
  return WalletModel.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { new: true, upsert: true }).lean();
}

export function assertSufficientBalance(balanceUSD: number, budgetUSD: number) {
  if (budgetUSD <= 0) return;
  const bal = balanceUSD ?? 0;
  if (bal < budgetUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance to fund this campaign (available $${bal.toFixed(2)}, required $${budgetUSD.toFixed(2)}). Top up your wallet first.`,
    );
  }
}

/** Ledger outflow: negative `campaign-spend` row + decrease wallet balance. */
export async function debitCampaignBudgetLedger(opts: {
  userId: Types.ObjectId;
  walletId: Types.ObjectId;
  campaignId: Types.ObjectId;
  amountUSD: number;
  referenceId: string;
  description: string;
}) {
  const { userId, walletId, campaignId, amountUSD, referenceId, description } = opts;
  if (amountUSD <= 0) return;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;
  await WalletModel.updateOne({ _id: walletId }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId,
    walletId,
    type: "campaign-spend",
    amountUSD: -amountUSD,
    status: "settled",
    campaignId,
    referenceId,
    description,
  });
}

/** Ledger inflow: positive `campaign-refund` row + increase wallet balance. */
export async function creditCampaignBudgetLedger(opts: {
  userId: Types.ObjectId;
  walletId: Types.ObjectId;
  campaignId: Types.ObjectId;
  amountUSD: number;
  referenceId: string;
  description: string;
}) {
  const { userId, walletId, campaignId, amountUSD, referenceId, description } = opts;
  if (amountUSD <= 0) return;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;
  await WalletModel.updateOne({ _id: walletId }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId,
    walletId,
    type: "campaign-refund",
    amountUSD,
    status: "settled",
    campaignId,
    referenceId,
    description,
  });
}

/** Alias used by campaign routes for budget refunds back to brand wallet. */
export const creditBrandWalletLedger = creditCampaignBudgetLedger;
