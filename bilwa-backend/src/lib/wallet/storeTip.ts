import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { StoreMiniAppModel, TransactionModel, WalletModel } from "../models/index.js";
import { newId } from "../utils/id.js";

async function ensureWallet(userId: Types.ObjectId) {
  return WalletModel.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { new: true, upsert: true });
}

export type TipCollectorSettings = {
  minAmountUSD?: number;
  maxAmountUSD?: number;
  presetAmounts?: number[];
};

export function parseTipCollectorSettings(raw?: Record<string, unknown>): Required<TipCollectorSettings> {
  const min = typeof raw?.minAmountUSD === "number" ? raw.minAmountUSD : Number(raw?.minAmountUSD) || 1;
  const max = typeof raw?.maxAmountUSD === "number" ? raw.maxAmountUSD : Number(raw?.maxAmountUSD) || 500;
  const presets = Array.isArray(raw?.presetAmounts)
    ? raw.presetAmounts.map((v) => Number(v)).filter((n) => n > 0)
    : [5, 10, 25];
  return {
    minAmountUSD: Math.max(0.5, Math.min(min, max)),
    maxAmountUSD: Math.max(min, Math.min(max, 10_000)),
    presetAmounts: presets.length ? presets.slice(0, 8) : [5, 10, 25],
  };
}

export function isTipCollectorType(type: string) {
  return type === "tip_collector" || type === "tip_calculator";
}

/** Debit buyer wallet and credit store owner for a mini-app tip. */
export async function collectStoreTip(opts: {
  storeId: Types.ObjectId;
  sellerUserId: Types.ObjectId;
  miniAppId: Types.ObjectId;
  miniAppTitle: string;
  buyerUserId: Types.ObjectId;
  amountUSD: number;
  settings?: Record<string, unknown>;
}) {
  const { storeId, sellerUserId, miniAppId, miniAppTitle, buyerUserId, amountUSD } = opts;
  const cfg = parseTipCollectorSettings(opts.settings);

  if (sellerUserId.equals(buyerUserId)) {
    throw ApiError.businessRule("You cannot tip your own store");
  }

  const amount = Math.round(amountUSD * 100) / 100;
  if (amount < cfg.minAmountUSD || amount > cfg.maxAmountUSD) {
    throw ApiError.badRequest(
      `Tip must be between $${cfg.minAmountUSD.toFixed(2)} and $${cfg.maxAmountUSD.toFixed(2)}.`,
    );
  }

  const buyerWallet = await ensureWallet(buyerUserId);
  if ((buyerWallet.balanceUSD ?? 0) < amount) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (need $${amount.toFixed(2)}). Top up your wallet to continue.`,
    );
  }

  const sellerWallet = await ensureWallet(sellerUserId);
  const tipRef = `store-tip:${newId("tip")}`;

  await WalletModel.updateOne({ _id: buyerWallet._id }, { $inc: { balanceUSD: -amount } });
  await TransactionModel.create({
    userId: buyerUserId,
    walletId: buyerWallet._id,
    type: "store-tip",
    amountUSD: -amount,
    status: "settled",
    referenceId: `${tipRef}:debit`,
    description: `Tip — ${miniAppTitle}`,
  });

  await WalletModel.updateOne(
    { _id: sellerWallet._id },
    { $inc: { balanceUSD: amount, payoutAvailableUSD: amount } },
  );
  await TransactionModel.create({
    userId: sellerUserId,
    walletId: sellerWallet._id,
    type: "store-tip",
    amountUSD: amount,
    status: "settled",
    referenceId: `${tipRef}:credit`,
    description: `Tip received — ${miniAppTitle}`,
  });

  await StoreMiniAppModel.updateOne({ _id: miniAppId }, { $inc: { responseCount: 1 } });

  return { amountUSD: amount, storeId, miniAppId, tipRef };
}
