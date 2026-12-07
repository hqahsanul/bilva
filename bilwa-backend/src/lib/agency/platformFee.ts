import type { Types } from "mongoose";
import { env } from "../config/env.js";
import { TransactionModel, WalletModel } from "../models/index.js";

/** Credit negotiated platform fee to optional platform wallet (when configured). */
export async function recordPlatformFeeLedger(params: {
  amountUSD: number;
  campaignId: Types.ObjectId;
  deliverableId: string;
  agencyId: Types.ObjectId;
}): Promise<void> {
  const platformUserId = env.PLATFORM_FEE_USER_ID?.trim();
  if (!platformUserId || params.amountUSD <= 0) return;

  const referenceId = `agency-fee:${params.deliverableId}`;
  const existing = await TransactionModel.findOne({
    userId: platformUserId,
    type: "fee",
    referenceId,
  }).lean();
  if (existing) return;

  const wallet = await WalletModel.findOneAndUpdate(
    { userId: platformUserId },
    { $setOnInsert: { userId: platformUserId } },
    { new: true, upsert: true },
  );

  await TransactionModel.create({
    userId: platformUserId,
    walletId: wallet._id,
    type: "fee",
    amountUSD: params.amountUSD,
    status: "settled",
    description: `Agency campaign commission (${params.agencyId})`,
    campaignId: params.campaignId,
    referenceId,
  });

  wallet.balanceUSD = (wallet.balanceUSD ?? 0) + params.amountUSD;
  await wallet.save();
}
