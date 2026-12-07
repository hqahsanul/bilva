import type { Types } from "mongoose";
import { env } from "../config/env.js";
import { ApiError } from "../errors/index.js";
import { TransactionModel } from "../models/transaction.model.js";
import { WalletModel } from "../models/wallet.model.js";
import { assertSufficientBalance, ensureBrandWallet } from "./campaignBudget.js";

export async function debitGiftedListingFee(opts: {
  brandUserId: Types.ObjectId;
  listingPubId: string;
  amountUSD: number;
  title: string;
}) {
  const { brandUserId, listingPubId, amountUSD, title } = opts;
  if (amountUSD <= 0) return;

  const wallet = await ensureBrandWallet(brandUserId);
  if (!wallet) throw ApiError.internal("Wallet not available");

  assertSufficientBalance(wallet.balanceUSD ?? 0, amountUSD);

  const referenceId = `gifted-listing-fee:${listingPubId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;

  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId: brandUserId,
    walletId: wallet._id,
    type: "fee",
    amountUSD: -amountUSD,
    status: "settled",
    referenceId,
    description: `Gifted listing fee — ${title}`,
  });

  const platformUserId = env.PLATFORM_FEE_USER_ID?.trim();
  if (!platformUserId || platformUserId === String(brandUserId)) return;

  const platformRef = `gifted-listing-fee-platform:${listingPubId}`;
  const platformDup = await TransactionModel.findOne({ referenceId: platformRef }).lean();
  if (platformDup) return;

  const platformWallet = await WalletModel.findOneAndUpdate(
    { userId: platformUserId },
    { $setOnInsert: { userId: platformUserId } },
    { new: true, upsert: true },
  );

  await WalletModel.updateOne({ _id: platformWallet._id }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId: platformUserId,
    walletId: platformWallet._id,
    type: "fee",
    amountUSD,
    status: "settled",
    referenceId: platformRef,
    description: `Gifted listing platform fee — ${title}`,
  });
}
