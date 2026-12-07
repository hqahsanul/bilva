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

/** One-time sponsorship: debit brand and credit creator when the creator accepts. */
export async function settleSponsorshipOnAccept(opts: {
  brandUserId: Types.ObjectId;
  creatorUserId: Types.ObjectId;
  requestId: string;
  amountUSD: number;
  title: string;
}) {
  const { brandUserId, creatorUserId, requestId, amountUSD, title } = opts;
  if (amountUSD <= 0) throw ApiError.businessRule("Sponsorship amount must be greater than zero");

  const lockRef = `spr-lock-${requestId}`;
  const payRef = `spr-pay-${requestId}`;

  const dupLock = await TransactionModel.findOne({ referenceId: lockRef }).lean();
  if (dupLock) throw ApiError.conflict("Sponsorship payment already processed");

  const brandWallet = await getOrCreateWallet(brandUserId);
  const bal = brandWallet.balanceUSD ?? 0;
  if (bal < amountUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (available $${bal.toFixed(2)}, required $${amountUSD.toFixed(2)}). Top up your wallet first.`,
    );
  }

  await WalletModel.updateOne({ _id: brandWallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId: brandUserId,
    walletId: brandWallet._id,
    type: "sponsorship-hold",
    amountUSD: -amountUSD,
    status: "settled",
    referenceId: lockRef,
    description: `Sponsorship — ${title}`,
  });

  const dupPay = await TransactionModel.findOne({ referenceId: payRef }).lean();
  if (dupPay) return;

  const creatorWallet = await getOrCreateWallet(creatorUserId);
  await WalletModel.updateOne({ _id: creatorWallet._id }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId: creatorUserId,
    walletId: creatorWallet._id,
    type: "sponsorship-payout",
    amountUSD,
    status: "settled",
    referenceId: payRef,
    description: `Sponsorship payout — ${title}`,
  });
}
