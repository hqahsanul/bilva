import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { TransactionModel } from "../models/transaction.model.js";
import { WalletModel } from "../models/wallet.model.js";

async function getOrCreateWallet(userId: Types.ObjectId) {
  const wallet = await WalletModel.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { new: true, upsert: true },
  );
  if (!wallet) throw ApiError.internal("Wallet not available");
  return wallet;
}

/** Move brand funds into contract escrow (debit brand wallet). */
export async function lockBrandEscrowForHeaderRent(opts: {
  brandUserId: Types.ObjectId;
  contractId: string;
  amountUSD: number;
  title: string;
}) {
  const { brandUserId, contractId, amountUSD, title } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `hrn-lock-${contractId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Escrow already funded for this contract");

  const wallet = await getOrCreateWallet(brandUserId);
  const bal = wallet.balanceUSD ?? 0;
  if (bal < amountUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (available $${bal.toFixed(2)}, required $${amountUSD.toFixed(2)}). Top up your wallet first.`,
    );
  }

  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId: brandUserId,
    walletId: wallet._id,
    type: "header-rent-hold",
    amountUSD: -amountUSD,
    status: "settled",
    referenceId,
    description: `Header rent escrow — ${title}`,
  });
}

/** Release escrow to creator (credit creator wallet). */
export async function releaseHeaderRentEscrow(opts: {
  creatorUserId: Types.ObjectId;
  contractId: string;
  amountUSD: number;
  title: string;
  releaseId: string;
}) {
  const { creatorUserId, contractId, amountUSD, title, releaseId } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `hrn-release-${contractId}-${releaseId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Release already recorded");

  const wallet = await getOrCreateWallet(creatorUserId);
  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId: creatorUserId,
    walletId: wallet._id,
    type: "header-rent-release",
    amountUSD,
    status: "settled",
    referenceId,
    description: `Header rent payout — ${title}`,
  });
}

/** Return unused escrow to brand. */
export async function refundHeaderRentEscrow(opts: {
  brandUserId: Types.ObjectId;
  contractId: string;
  amountUSD: number;
  title: string;
  reason: string;
}) {
  const { brandUserId, contractId, amountUSD, title, reason } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `hrn-refund-${contractId}-${reason}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;

  const wallet = await getOrCreateWallet(brandUserId);
  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId: brandUserId,
    walletId: wallet._id,
    type: "header-rent-refund",
    amountUSD,
    status: "settled",
    referenceId,
    description: `Header rent refund — ${title}`,
  });
}

/** Brand adds more funds to an active contract escrow. */
export async function addBrandEscrowForHeaderRent(opts: {
  brandUserId: Types.ObjectId;
  contractId: string;
  amountUSD: number;
  title: string;
  topUpId: string;
}) {
  const { brandUserId, contractId, amountUSD, title, topUpId } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `hrn-topup-${contractId}-${topUpId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Top-up already recorded");

  const wallet = await getOrCreateWallet(brandUserId);
  const bal = wallet.balanceUSD ?? 0;
  if (bal < amountUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (available $${bal.toFixed(2)}, required $${amountUSD.toFixed(2)}).`,
    );
  }

  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId: brandUserId,
    walletId: wallet._id,
    type: "header-rent-hold",
    amountUSD: -amountUSD,
    status: "settled",
    referenceId,
    description: `Header rent escrow top-up — ${title}`,
  });
}
