import { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { EventModel } from "../models/event.model.js";
import { notifyUser } from "../email/notifyUser.js";
import { TicketModel } from "../models/ticket.model.js";
import { TicketTierModel } from "../models/ticket-tier.model.js";
import { PromoCodeModel } from "../models/promo-code.model.js";
import { newId } from "../utils/id.js";
import { assertNotEventBanned } from "./event-moderation.js";
import { publishEventLiveUpdate } from "./event-live.js";
import {
  debitWalletForEventTicket,
  debitWalletForEventTickets,
  creditOrganizerForEventTickets,
  tierPriceCentsToUsd,
} from "../wallet/eventTicket.js";
import { assertNotBlocklisted } from "../trust/blocklist.js";
import { BrandModel } from "../models/brand.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { logger } from "../logger/index.js";
const MAX_TICKETS_PER_BOOKING = 10;

async function uniqueCheckInCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = Math.random().toString(36).slice(2, 10).toUpperCase();
    const exists = await TicketModel.exists({ checkInCode: code });
    if (!exists) return code;
  }
  throw ApiError.internal("Could not allocate check-in code");
}

export type TicketAttendee = {
  fullName: string;
  age: number;
  answers?: Record<string, string | string[]>;
};

export type BookEventTicketOpts = {
  userId: Types.ObjectId;
  eventId: string;
  tierId: string;
  useWallet: boolean;
};

/** Book one or more tickets for the same tier (each attendee = one ticket / QR). */
export async function bookEventTickets(opts: {
  userId: Types.ObjectId;
  eventId: string;
  tierId: string;
  useWallet: boolean;
  attendees: TicketAttendee[];
  promoCode?: string;
}) {
  const { userId, useWallet, attendees, promoCode } = opts;
  const quantity = attendees.length;

  if (quantity < 1 || quantity > MAX_TICKETS_PER_BOOKING) {
    throw ApiError.badRequest(`Book between 1 and ${MAX_TICKETS_PER_BOOKING} tickets`);
  }

  await assertNotBlocklisted(userId);

  const eventId = String(opts.eventId);
  const event = eventId.startsWith("evt_")
    ? await EventModel.findOne({ pub_id: eventId }).lean()
    : Types.ObjectId.isValid(eventId)
      ? await EventModel.findById(eventId).lean()
      : null;
  if (!event || event.status !== "published") throw ApiError.notFound("Event not found");
  await assertNotEventBanned(event._id, userId);

  const tierId = String(opts.tierId);
  const tier = tierId.startsWith("ttr_")
    ? await TicketTierModel.findOne({ pub_id: tierId, eventId: event._id }).lean()
    : Types.ObjectId.isValid(tierId)
      ? await TicketTierModel.findOne({ _id: tierId, eventId: event._id }).lean()
      : null;
  if (!tier) throw ApiError.notFound("Ticket tier not found");
  if (!tier.isActive) throw ApiError.businessRule("This ticket tier is inactive");

  if (quantity < (tier.minPerOrder ?? 1)) {
    throw ApiError.badRequest(`You must book at least ${tier.minPerOrder} tickets for this tier`);
  }
  if (quantity > (tier.maxPerOrder ?? MAX_TICKETS_PER_BOOKING)) {
    throw ApiError.badRequest(`You can book at most ${tier.maxPerOrder ?? MAX_TICKETS_PER_BOOKING} tickets for this tier`);
  }

  const now = new Date();
  if (tier.salesStartAt && now < tier.salesStartAt) {
    throw ApiError.businessRule("Ticket sales have not started for this tier");
  }
  if (tier.salesEndAt && now > tier.salesEndAt) {
    throw ApiError.businessRule("Ticket sales have ended for this tier");
  }

  const sold = await TicketModel.countDocuments({ tierId: tier._id, status: "confirmed" });
  if (sold + quantity > tier.quantityTotal) {
    throw ApiError.businessRule("Not enough tickets left for this tier");
  }

  let effectivePriceCents = tier.priceCents;
  let appliedPromoCodeId: Types.ObjectId | undefined;

  if (promoCode && effectivePriceCents > 0) {
    const code = await PromoCodeModel.findOne({ eventId: event._id, code: promoCode });
    if (!code) throw ApiError.badRequest("Invalid promo code");
    if (!code.isActive) throw ApiError.badRequest("Promo code is inactive");
    if (code.maxUses && code.usesCount >= code.maxUses) throw ApiError.badRequest("Promo code limit reached");
    const today = new Date();
    if (code.validFrom && today < code.validFrom) throw ApiError.badRequest("Promo code is not yet valid");
    if (code.validUntil && today > code.validUntil) throw ApiError.badRequest("Promo code has expired");

    if (code.discountType === "percentage") {
      effectivePriceCents = Math.max(0, Math.floor(effectivePriceCents * (1 - code.discountValue / 100)));
    } else {
      effectivePriceCents = Math.max(0, effectivePriceCents - code.discountValue);
    }
    appliedPromoCodeId = code._id;
  }

  const unitUsd = tierPriceCentsToUsd(effectivePriceCents);
  const totalUsd = unitUsd * quantity;
  const pricePaidCents = effectivePriceCents > 0 ? effectivePriceCents : undefined;

  if (appliedPromoCodeId) {
    await PromoCodeModel.updateOne({ _id: appliedPromoCodeId }, { $inc: { usesCount: 1 } });
  }

  const purchaseId = newId("pur");
  const createdTickets: Array<{ _id: Types.ObjectId; pub_id: string }> = [];
  try {
    for (const a of attendees) {
      if (event.customQuestions && event.customQuestions.length > 0) {
        for (const q of event.customQuestions) {
          if (q.required && (!a.answers || !a.answers[q.id])) {
            throw ApiError.badRequest(`Missing required answer for question: ${q.label}`);
          }
        }
      }

      const customAnswers = [];
      if (a.answers && event.customQuestions) {
        for (const [qId, val] of Object.entries(a.answers)) {
          if (event.customQuestions.some(q => q.id === qId)) {
            customAnswers.push({ questionId: qId, value: val });
          }
        }
      }

      const checkInCode = await uniqueCheckInCode();
      const ticket = await TicketModel.create({
        eventId: event._id,
        tierId: tier._id,
        userId,
        status: "confirmed",
        checkInCode,
        pricePaidCents,
        holderFullName: a.fullName.trim(),
        holderAge: a.age,
        purchaseId,
        customAnswers,
      });
      createdTickets.push({ _id: ticket._id, pub_id: ticket.pub_id });
    }
  } catch (e: unknown) {
    if (createdTickets.length) {
      await TicketModel.deleteMany({ _id: { $in: createdTickets.map((t) => t._id) } });
    }
    const code = (e as { code?: number }).code;
    if (code === 11_000 || code === 11000) {
      throw ApiError.conflict("Could not complete booking — try again");
    }
    throw e;
  }

  const createdIds = createdTickets.map((t) => t.pub_id);

  if (totalUsd > 0 && useWallet) {
    try {
      if (quantity === 1) {
        await debitWalletForEventTicket({
          userId,
          amountUSD: totalUsd,
          eventId: event._id,
          ticketId: createdIds[0]!,
          tierName: tier.name,
          eventTitle: event.title ?? "Event",
        });
      } else {
        await debitWalletForEventTickets({
          userId,
          amountUSD: totalUsd,
          eventId: event._id,
          ticketIds: createdIds,
          tierName: tier.name,
          eventTitle: event.title ?? "Event",
        });
      }
    } catch (e) {
      await TicketModel.deleteMany({ _id: { $in: createdTickets.map((t) => t._id) } });
      throw e;
    }
  }

  if (totalUsd > 0) {
    try {
      let organizerUserId: Types.ObjectId | undefined;
      if (event.ownerBrandId) {
        const b = await BrandModel.findOne({ pub_id: event.ownerBrandId }).lean();
        if (b) organizerUserId = b.userId;
      } else if (event.ownerCreatorId) {
        const c = await CreatorModel.findOne({ pub_id: event.ownerCreatorId }).lean();
        if (c) organizerUserId = c.userId;
      }

      if (organizerUserId) {
        await creditOrganizerForEventTickets({
          organizerUserId,
          amountUSD: totalUsd,
          eventId: event._id,
          ticketIds: createdIds,
          tierName: tier.name,
          eventTitle: event.title ?? "Event",
        });
      }
    } catch (e) {
      logger.error("Failed to credit organizer wallet", { error: e, eventId: event._id, amountUSD: totalUsd });
    }
  }

  const tickets = await TicketModel.find({ _id: { $in: createdTickets.map((t) => t._id) } }).lean();
  const note =
    effectivePriceCents > 0
      ? `${event.title}: ${quantity}× ${tier.name} ($${totalUsd.toFixed(2)}${useWallet ? " charged to your wallet" : " paid"})`
      : `${event.title}: ${quantity}× ${tier.name}`;

  await notifyUser({
    userId,
    type: "event_ticket_booked",
    title: quantity === 1 ? "Ticket confirmed" : `${quantity} tickets confirmed`,
    body: note,
    link: `/events/${event.slug ?? event.pub_id}`,
    meta: { eventId: event.pub_id, tierId: tier.pub_id, quantity, ticketIds: createdIds, priceCents: effectivePriceCents },
  });

  await publishEventLiveUpdate(event._id, "ticket_booked", {
    quantity,
    ticketIds: createdIds,
    tierId: tier.pub_id,
    tierName: tier.name,
    priceCents: effectivePriceCents,
  });

  return { tickets, event, tier };
}

/** Legacy single-ticket helper used only when attendee list is unavailable (placeholder holder). */
export async function bookEventTicket(opts: BookEventTicketOpts) {
  return bookEventTickets({
    ...opts,
    attendees: [{ fullName: "Guest", age: 0 }],
  });
}
