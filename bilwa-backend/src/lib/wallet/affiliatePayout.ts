import type { Types } from "mongoose";
import { customAlphabet } from "nanoid";
import { ApiError } from "../errors/index.js";
import { BrandModel } from "../models/brand.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { TransactionModel } from "../models/transaction.model.js";
import { WalletModel } from "../models/wallet.model.js";
import { assertSufficientBalance, ensureBrandWallet } from "./campaignBudget.js";

const refSuffix = customAlphabet("23456789abcdefghijkmnpqrstuvwxyz", 12);

export async function settleAffiliateCommission(opts: {
  brandUserId: Types.ObjectId;
  creatorUserId: Types.ObjectId;
  linkId: Types.ObjectId;
  commissionCents: number;
}) {
  const amountUSD = opts.commissionCents / 100;
  if (amountUSD <= 0) return;

  const referenceId = `aff_${opts.linkId}_${refSuffix()}`;
  const dup = await TransactionModel.exists({ referenceId });
  if (dup) return;

  const brandWallet = await ensureBrandWallet(opts.brandUserId);
  assertSufficientBalance(brandWallet.balanceUSD ?? 0, amountUSD);

  let creatorWallet = await WalletModel.findOne({ userId: opts.creatorUserId }).lean();
  if (!creatorWallet) {
    creatorWallet = await WalletModel.create({ userId: opts.creatorUserId });
  }

  await WalletModel.updateOne({ _id: brandWallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await WalletModel.updateOne({ _id: creatorWallet._id }, { $inc: { balanceUSD: amountUSD } });

  await TransactionModel.create([
    {
      userId: opts.brandUserId,
      walletId: brandWallet._id,
      type: "campaign-spend",
      amountUSD: -amountUSD,
      status: "settled",
      referenceId: `${referenceId}_brand`,
      description: "Affiliate commission",
    },
    {
      userId: opts.creatorUserId,
      walletId: creatorWallet._id,
      type: "payout",
      amountUSD,
      status: "settled",
      referenceId: `${referenceId}_creator`,
      description: "Affiliate commission earned",
    },
  ]);
}

export async function resolveAffiliateParties(brandId: Types.ObjectId, creatorId: Types.ObjectId) {
  const [brand, creator] = await Promise.all([
    BrandModel.findById(brandId).lean(),
    CreatorModel.findById(creatorId).lean(),
  ]);
  if (!brand || !creator) throw ApiError.notFound("Brand or creator not found");
  return { brand, creator };
}
