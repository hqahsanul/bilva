import type { Types } from "mongoose";
import { TransactionModel, WalletModel } from "../models/index.js";

export async function ensureHostWallet(userId: Types.ObjectId) {
  return WalletModel.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { new: true, upsert: true });
}

export async function isClipCampaignEscrowReserved(campaignId: Types.ObjectId): Promise<boolean> {
  const dup = await TransactionModel.findOne({ referenceId: `clip-spend:${campaignId}` }).lean();
  return !!dup;
}

export async function debitClipCampaignBudget(opts: {
  userId: Types.ObjectId;
  walletId: Types.ObjectId;
  campaignId: Types.ObjectId;
  amountUSD: number;
}) {
  const { userId, walletId, campaignId, amountUSD } = opts;
  if (amountUSD <= 0) return;
  const referenceId = `clip-spend:${campaignId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;
  await WalletModel.updateOne({ _id: walletId }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId,
    walletId,
    type: "clip-campaign-spend",
    amountUSD: -amountUSD,
    status: "settled",
    campaignId,
    referenceId,
    description: "Clip campaign budget reserved",
  });
}

export async function creditClipperPayout(opts: {
  creatorUserId: Types.ObjectId;
  campaignId: Types.ObjectId;
  submissionId: Types.ObjectId;
  amountUSD: number;
  /** Prefer public ids in ledger reference when available. */
  submissionPubId?: string;
  campaignTitle?: string;
}) {
  const { creatorUserId, campaignId, submissionId, amountUSD, submissionPubId, campaignTitle } = opts;
  if (amountUSD <= 0) return;
  const refKey = submissionPubId || String(submissionId);
  const referenceId = `clip-payout:${refKey}`;
  const legacyRef = `clip-payout:${String(submissionId)}`;
  const dup = await TransactionModel.findOne({
    $or: [{ referenceId }, { referenceId: legacyRef }],
  }).lean();
  if (dup) return;

  const wallet = await ensureHostWallet(creatorUserId);
  await TransactionModel.create({
    userId: creatorUserId,
    walletId: wallet._id,
    type: "clip-payout",
    amountUSD,
    status: "settled",
    campaignId,
    referenceId,
    description: campaignTitle
      ? `Clip campaign earnings — ${campaignTitle}`
      : "Clip campaign earnings",
  });
  wallet.balanceUSD = (wallet.balanceUSD ?? 0) + amountUSD;
  wallet.payoutAvailableUSD = (wallet.payoutAvailableUSD ?? 0) + amountUSD;
  await wallet.save();
}
