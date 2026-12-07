import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { TransactionModel } from "../models/transaction.model.js";
import { WalletModel } from "../models/wallet.model.js";

export function tierPriceCentsToUsd(priceCents: number): number {
  return Math.round(priceCents) / 100;
}

/** Buyer wallet debit + `event-ticket` ledger row (negative amountUSD). */
export async function debitWalletForEventTicket(opts: {
  userId: Types.ObjectId;
  amountUSD: number;
  eventId: Types.ObjectId;
  ticketId: string;
  tierName: string;
  eventTitle: string;
}) {
  const { userId, amountUSD, eventId, ticketId, tierName, eventTitle } = opts;
  if (amountUSD <= 0) return;
  const wallet = await WalletModel.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { new: true, upsert: true },
  );
  if (!wallet) throw ApiError.internal("Wallet not available");
  const bal = wallet.balanceUSD ?? 0;
  if (bal < amountUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (available $${bal.toFixed(2)}, ticket $${amountUSD.toFixed(2)}). Top up your wallet first.`,
    );
  }
  const referenceId = `evt-tkt-pay-${ticketId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Payment already recorded for this ticket");
  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId,
    walletId: wallet._id,
    type: "event-ticket",
    amountUSD: -amountUSD,
    status: "settled",
    eventId,
    referenceId,
    description: `Event ticket — ${eventTitle} / ${tierName}`,
  });
}

/** Single wallet debit for a multi-ticket purchase (one ledger row). */
export async function debitWalletForEventTickets(opts: {
  userId: Types.ObjectId;
  amountUSD: number;
  eventId: Types.ObjectId;
  ticketIds: string[];
  tierName: string;
  eventTitle: string;
}) {
  const { userId, amountUSD, eventId, ticketIds, tierName, eventTitle } = opts;
  if (amountUSD <= 0) return;
  if (ticketIds.length === 0) throw ApiError.badRequest("No tickets for payment");

  const wallet = await WalletModel.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { new: true, upsert: true },
  );
  if (!wallet) throw ApiError.internal("Wallet not available");
  const bal = wallet.balanceUSD ?? 0;
  if (bal < amountUSD) {
    throw ApiError.businessRule(
      `Insufficient wallet balance (available $${bal.toFixed(2)}, total $${amountUSD.toFixed(2)}). Top up your wallet to continue.`,
    );
  }
  const sorted = [...ticketIds].sort();
  const referenceId = `evt-tkt-pay-${sorted[0]}-n${sorted.length}`;

  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) throw ApiError.conflict("Payment already recorded for this booking");

  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: -amountUSD } });
  await TransactionModel.create({
    userId,
    walletId: wallet._id,
    type: "event-ticket",
    amountUSD: -amountUSD,
    status: "settled",
    eventId,
    referenceId,
    description: `Event tickets (${sorted.length}) — ${eventTitle} / ${tierName}`,
  });
}

/** Refund to buyer wallet when a paid ticket is cancelled before the event. */
export async function creditWalletEventTicketRefund(opts: {
  userId: Types.ObjectId;
  amountUSD: number;
  eventId: Types.ObjectId;
  ticketId: string;
  eventTitle: string;
}) {
  const { userId, amountUSD, eventId, ticketId, eventTitle } = opts;
  if (amountUSD <= 0) return;
  const wallet = await WalletModel.findOne({ userId });
  if (!wallet) throw ApiError.internal("Wallet not found");
  const referenceId = `evt-tkt-refund-${ticketId}`;
  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;
  await WalletModel.updateOne({ _id: wallet._id }, { $inc: { balanceUSD: amountUSD } });
  await TransactionModel.create({
    userId,
    walletId: wallet._id,
    type: "refund",
    amountUSD,
    status: "settled",
    eventId,
    referenceId,
    description: `Event ticket refund — ${eventTitle}`,
  });
}

/** Credit the event organizer's wallet for a ticket sale. */
export async function creditOrganizerForEventTickets(opts: {
  organizerUserId: Types.ObjectId;
  amountUSD: number;
  eventId: Types.ObjectId;
  ticketIds: string[];
  tierName: string;
  eventTitle: string;
}) {
  const { organizerUserId, amountUSD, eventId, ticketIds, tierName, eventTitle } = opts;
  if (amountUSD <= 0) return;
  
  const wallet = await WalletModel.findOneAndUpdate(
    { userId: organizerUserId },
    { $setOnInsert: { userId: organizerUserId } },
    { new: true, upsert: true },
  );

  const referenceId = ticketIds.length === 1 
    ? `evt-tkt-sale-${ticketIds[0]}` 
    : `evt-tkt-sale-${ticketIds[0]}-n${ticketIds.length}`;

  const dup = await TransactionModel.findOne({ referenceId }).lean();
  if (dup) return;

  await WalletModel.updateOne(
    { _id: wallet._id },
    { $inc: { balanceUSD: amountUSD, payoutAvailableUSD: amountUSD } }
  );

  await TransactionModel.create({
    userId: organizerUserId,
    walletId: wallet._id,
    type: "event-sale",
    amountUSD,
    status: "settled",
    eventId,
    referenceId,
    description: `Event ticket sale${ticketIds.length > 1 ? ` (${ticketIds.length})` : ""} — ${eventTitle} / ${tierName}`,
  });
}
