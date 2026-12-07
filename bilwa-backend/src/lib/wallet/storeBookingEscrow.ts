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

/** Buyer funds held in escrow when requesting a paid booking. */
export async function lockStoreBookingEscrow(opts: {
  buyerUserId: Types.ObjectId;
  bookingId: Types.ObjectId;
  amountUSD: number;
  serviceTitle: string;
}) {
  const { buyerUserId, bookingId, amountUSD, serviceTitle } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `store-bkg-hold:${bookingId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Booking payment already held");

  const wallet = await ensureWallet(buyerUserId);
  const bal = wallet.balanceUSD ?? 0;
  if (bal < amountUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (available $${bal.toFixed(2)}, required $${amountUSD.toFixed(2)}). Top up your wallet to book.`,
    );
  }

  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId: buyerUserId,
    walletId: wallet._id,
    type: "store-booking-hold",
    amountUSD: -amountUSD,
    status: "settled",
    referenceId,
    description: `Booking escrow — ${serviceTitle}`,
  });
}

/** Release escrow to the store owner when the booking is confirmed. */
export async function releaseStoreBookingEscrow(opts: {
  sellerUserId: Types.ObjectId;
  bookingId: Types.ObjectId;
  amountUSD: number;
  serviceTitle: string;
}) {
  const { sellerUserId, bookingId, amountUSD, serviceTitle } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `store-bkg-release:${bookingId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Booking payout already released");

  const wallet = await ensureWallet(sellerUserId);
  await WalletModel.updateOne(
    { _id: wallet._id },
    { $inc: { balanceUSD: amountUSD, payoutAvailableUSD: amountUSD } },
  );
  await TransactionModel.create({
    userId: sellerUserId,
    walletId: wallet._id,
    type: "store-booking-release",
    amountUSD,
    status: "settled",
    referenceId,
    description: `Booking payout — ${serviceTitle}`,
  });
}

/** Return escrow to the buyer when the booking is declined or cancelled. */
export async function refundStoreBookingEscrow(opts: {
  buyerUserId: Types.ObjectId;
  bookingId: Types.ObjectId;
  amountUSD: number;
  serviceTitle: string;
}) {
  const { buyerUserId, bookingId, amountUSD, serviceTitle } = opts;
  if (amountUSD <= 0) return;

  const referenceId = `store-bkg-refund:${bookingId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;

  const wallet = await ensureWallet(buyerUserId);
  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId: buyerUserId,
    walletId: wallet._id,
    type: "store-booking-refund",
    amountUSD,
    status: "settled",
    referenceId,
    description: `Booking refund — ${serviceTitle}`,
  });
}
