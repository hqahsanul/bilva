import type { Types } from "mongoose";
import { MessageModel } from "../models/message.model.js";
import { ThreadModel } from "../models/thread.model.js";

export type SponsorshipMessageStatus = "pending" | "accepted" | "declined" | "cancelled";

/** Brand sponsorship offer card in the brand↔creator thread. */
export async function postSponsorshipOfferMessage(opts: {
  threadId: Types.ObjectId;
  brandUserId: Types.ObjectId;
  requestId: string;
  title: string;
  message: string;
  amountUSD: number;
}) {
  const preview = `Sponsorship · $${opts.amountUSD.toLocaleString("en-US")} — ${opts.title}`;

  const msg = await MessageModel.create({
    threadId: opts.threadId,
    fromUserId: opts.brandUserId,
    fromRole: "brand",
    type: "sponsorship",
    body: opts.title,
    sponsorship: {
      requestId: opts.requestId,
      amountUSD: opts.amountUSD,
      title: opts.title,
      message: opts.message,
      status: "pending",
    },
    readBy: [opts.brandUserId],
  });

  const thread = await ThreadModel.findById(opts.threadId);
  if (thread) {
    thread.preview = preview;
    thread.lastMessageAt = new Date();
    for (const uid of thread.participantUserIds) {
      if (uid.equals(opts.brandUserId)) continue;
      const current = thread.unreadByUser?.get(String(uid)) ?? 0;
      thread.unreadByUser?.set(String(uid), current + 1);
    }
    await thread.save();
  }

  return msg;
}

/** Keep inbox cards in sync when the offer is accepted, declined, or cancelled. */
export async function syncSponsorshipMessageStatus(requestId: string, status: SponsorshipMessageStatus) {
  await MessageModel.updateMany(
    { type: "sponsorship", "sponsorship.requestId": requestId },
    { $set: { "sponsorship.status": status } },
  );
}
