import { TransactionModel } from "../models/transaction.model.js";
import { WalletModel } from "../models/wallet.model.js";

/** Mark a pending wallet top-up as settled and credit the wallet (idempotent). */
export async function settleWalletTopupByReference(referenceId: string) {
  const transaction = await TransactionModel.findOne({
    referenceId,
    type: "topup",
    status: "pending",
  });
  if (!transaction) return null;
  transaction.status = "settled";
  await transaction.save();
  await WalletModel.findByIdAndUpdate(transaction.walletId, {
    $inc: { balanceUSD: transaction.amountUSD },
  });
  return transaction;
}
