import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { TransactionModel, WalletModel } from "../models/index.js";

async function ensureWallet(userId: Types.ObjectId) {
  const wallet = await WalletModel.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { new: true, upsert: true },
  );
  if (!wallet) throw ApiError.internal("Wallet not available");
  return wallet;
}

/** Hold buyer funds for physical / menu / service orders until the seller fulfills. */
export async function lockStoreOrderEscrow(opts: {
  buyerUserId: Types.ObjectId;
  orderId: string;
  amountUSD: number;
  productTitle: string;
}) {
  const { buyerUserId, orderId, amountUSD, productTitle } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `store-ord-hold:${orderId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Order payment already held");

  const wallet = await ensureWallet(buyerUserId);
  const bal = wallet.balanceUSD ?? 0;
  if (bal < amountUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (available $${bal.toFixed(2)}, required $${amountUSD.toFixed(2)}). Top up your wallet to continue.`,
    );
  }

  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId: buyerUserId,
    walletId: wallet._id,
    type: "store-order-hold",
    amountUSD: -amountUSD,
    status: "settled",
    referenceId,
    description: `Order escrow — ${productTitle}`,
  });
}

export async function releaseStoreOrderEscrow(opts: {
  sellerUserId: Types.ObjectId;
  orderId: Types.ObjectId;
  amountUSD: number;
  productTitle: string;
}) {
  const { sellerUserId, orderId, amountUSD, productTitle } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `store-ord-release:${orderId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Order payout already released");

  const wallet = await ensureWallet(sellerUserId);
  await WalletModel.updateOne(
    { _id: wallet._id },
    { $inc: { balanceUSD: amountUSD, payoutAvailableUSD: amountUSD } },
  );
  await TransactionModel.create({
    userId: sellerUserId,
    walletId: wallet._id,
    type: "store-order-release",
    amountUSD,
    status: "settled",
    referenceId,
    description: `Order payout — ${productTitle}`,
  });
}

export async function refundStoreOrderEscrow(opts: {
  buyerUserId: Types.ObjectId;
  orderId: Types.ObjectId;
  amountUSD: number;
  productTitle: string;
}) {
  const { buyerUserId, orderId, amountUSD, productTitle } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `store-ord-refund:${orderId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;

  const wallet = await ensureWallet(buyerUserId);
  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId: buyerUserId,
    walletId: wallet._id,
    type: "store-order-refund",
    amountUSD,
    status: "settled",
    referenceId,
    description: `Order refund — ${productTitle}`,
  });
}
