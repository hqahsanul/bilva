import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  buildRotatingTicketQrPayload,
  buildCheckedInPassViewToken,
  remainingMsInQrWindow,
  TICKET_QR_PERIOD_SECONDS,
  creditWalletEventTicketRefund,
  EventModel,
  paginationQuerySchema,
  requireAuth,
  TicketModel,
  TicketTierModel,
  tierPriceCentsToUsd,
  validate,
} from "../lib/index.js";
import type { Ticket } from "../lib/models/ticket.model.js";

export const meTicketsRouter = Router();

/** All confirmed passes the user holds for this event tier (across purchases). */
async function findTierTicketsForUser(ticket: Pick<Ticket, "userId" | "eventId" | "tierId">) {
  return TicketModel.find({
    userId: ticket.userId,
    eventId: ticket.eventId,
    tierId: ticket.tierId,
    status: "confirmed",
  })
    .sort({ createdAt: 1 })
    .lean();
}

function mapPassTicketPublic(t: Ticket & { checkInCode: string }) {
  const { checkInCode, _id, pub_id, ...rest } = t;
  return {
    id: pub_id,
    eventId: rest.eventId,
    tierId: rest.tierId,
    status: rest.status,
    checkedInAt: rest.checkedInAt,
    cancelledAt: rest.cancelledAt,
    pricePaidCents: rest.pricePaidCents,
    holderFullName: rest.holderFullName,
    holderAge: rest.holderAge,
    purchaseId: rest.purchaseId,
    createdAt: rest.createdAt,
    updatedAt: rest.updatedAt,
    customAnswers: rest.customAnswers,
    passViewToken: rest.checkedInAt ? buildCheckedInPassViewToken(pub_id) : undefined,
  };
}

const ticketIdParams = z.object({
  ticketId: z
    .string()
    .regex(/^tix_[A-Za-z0-9]+$/, "Invalid ticket id")
    .max(64),
});

meTicketsRouter.get(
  "/",
  requireAuth,
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number };
    const userId = req.authUserId!;
    const filter = { userId, status: "confirmed" as const };
    const [rows, total] = await Promise.all([
      TicketModel.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.pageSize).limit(q.pageSize).lean(),
      TicketModel.countDocuments(filter),
    ]);
    const eventIds = [...new Set(rows.map((r) => r.eventId))];
    const tierIds = [...new Set(rows.map((r) => r.tierId))];
    const [events, tiers] = await Promise.all([
      eventIds.length ? EventModel.find({ _id: { $in: eventIds } }).select("_id pub_id title slug startsAt status").lean() : [],
      tierIds.length ? TicketTierModel.find({ _id: { $in: tierIds } }).select("_id pub_id name priceCents").lean() : [],
    ]);
    const evMap = new Map(events.map((e) => [String(e._id), e]));
    const tierMap = new Map(tiers.map((t) => [String(t._id), t]));
    const data = rows.map((t) => {
      const ev = evMap.get(String(t.eventId));
      const tier = tierMap.get(String(t.tierId));
      return {
        ticket: {
          id: t.pub_id,
          eventId: t.eventId,
          tierId: t.tierId,
          status: t.status,
          checkedInAt: t.checkedInAt,
          holderFullName: t.holderFullName,
          holderAge: t.holderAge,
        },
        event: ev
          ? {
              id: ev.pub_id,
              title: ev.title,
              slug: ev.slug,
              startsAt: ev.startsAt,
              status: ev.status,
            }
          : null,
        tier: tier ? { id: tier.pub_id, name: tier.name, priceCents: tier.priceCents } : null,
      };
    });
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

meTicketsRouter.get(
  "/groups",
  requireAuth,
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number };
    const userId = req.authUserId!;
    const match = { userId, status: "confirmed" as const };
    const skip = (q.page - 1) * q.pageSize;

    const [groupRows, countRows] = await Promise.all([
      TicketModel.aggregate<{
        _id: { eventId: Types.ObjectId; tierId: Types.ObjectId };
        quantity: number;
        latestAt: Date;
        previewTicketId: Types.ObjectId;
        tickets: { id: Types.ObjectId; holderFullName?: string; holderAge?: number; checkedInAt?: Date }[];
      }>([
        { $match: match },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: { eventId: "$eventId", tierId: "$tierId" },
            quantity: { $sum: 1 },
            latestAt: { $max: "$createdAt" },
            previewTicketId: { $first: "$_id" },
            tickets: {
              $push: {
                id: "$_id",
                holderFullName: "$holderFullName",
                holderAge: "$holderAge",
                checkedInAt: "$checkedInAt",
              },
            },
          },
        },
        { $sort: { latestAt: -1 } },
        { $skip: skip },
        { $limit: q.pageSize },
      ]),
      TicketModel.aggregate<{ total: number }>([
        { $match: match },
        { $group: { _id: { eventId: "$eventId", tierId: "$tierId" } } },
        { $count: "total" },
      ]),
    ]);

    const total = countRows[0]?.total ?? 0;
    const previewIds = groupRows.map((g) => g.previewTicketId);
    const previewTickets = previewIds.length
      ? await TicketModel.find({ _id: { $in: previewIds } })
          .select("_id pub_id checkedInAt")
          .lean()
      : [];
    const previewMap = new Map(previewTickets.map((t) => [String(t._id), t]));
    const eventIds = [...new Set(groupRows.map((g) => g._id.eventId))];
    const tierIds = [...new Set(groupRows.map((g) => g._id.tierId))];
    const [events, tiers] = await Promise.all([
      eventIds.length ? EventModel.find({ _id: { $in: eventIds } }).select("_id pub_id title slug startsAt status").lean() : [],
      tierIds.length ? TicketTierModel.find({ _id: { $in: tierIds } }).select("_id pub_id name priceCents").lean() : [],
    ]);
    const evMap = new Map(events.map((e) => [String(e._id), e]));
    const tierMap = new Map(tiers.map((t) => [String(t._id), t]));

    const ticketPubIds = await TicketModel.find({ _id: { $in: groupRows.flatMap((g) => g.tickets.map((t) => t.id)) } })
      .select("_id pub_id")
      .lean();
    const ticketPubIdMap = new Map(ticketPubIds.map((t) => [String(t._id), t.pub_id]));

    const data = groupRows.map((g) => {
      const ev = evMap.get(String(g._id.eventId));
      const tier = tierMap.get(String(g._id.tierId));
      const preview = previewMap.get(String(g.previewTicketId));
      return {
        eventId: g._id.eventId,
        tierId: g._id.tierId,
        quantity: g.quantity,
            previewTicketId: preview?.pub_id ?? String(g.previewTicketId),
        preview: preview
          ? {
              ticketId: preview.pub_id,
              checkedInAt: preview.checkedInAt,
            }
          : null,
        tickets: g.tickets.map((t) => ({
          id: ticketPubIdMap.get(String(t.id)) ?? String(t.id),
          holderFullName: t.holderFullName,
          holderAge: t.holderAge,
          checkedInAt: t.checkedInAt,
        })),
        event: ev
          ? {
              id: ev.pub_id,
              title: ev.title,
              slug: ev.slug,
              startsAt: ev.startsAt,
              status: ev.status,
            }
          : null,
        tier: tier ? { id: tier.pub_id, name: tier.name, priceCents: tier.priceCents } : null,
      };
    });

    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

meTicketsRouter.get(
  "/:ticketId/qr",
  requireAuth,
  validate({ params: ticketIdParams }),
  asyncHandler(async (req, res) => {
    const { ticketId } = req.params as z.infer<typeof ticketIdParams>;
    const userId = req.authUserId!;
    const ticket = await TicketModel.findOne({ pub_id: ticketId, userId, status: "confirmed" }).lean();
    if (!ticket) throw ApiError.notFound("Ticket not found");
    const qrPayload = buildRotatingTicketQrPayload(ticket.pub_id, ticket.checkInCode);
    const remainingMs = remainingMsInQrWindow();
    res.json({
      ticketId: ticket.pub_id,
      eventId: ticket.eventId,
      qrPayload,
      periodSeconds: TICKET_QR_PERIOD_SECONDS,
      remainingSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
    });
  }),
);

meTicketsRouter.get(
  "/:ticketId",
  requireAuth,
  validate({ params: ticketIdParams }),
  asyncHandler(async (req, res) => {
    const { ticketId } = req.params as z.infer<typeof ticketIdParams>;
    const userId = req.authUserId!;
    const ticket = await TicketModel.findOne({ pub_id: ticketId, userId }).lean();
    if (!ticket) throw ApiError.notFound("Ticket not found");
    const tierTickets = await findTierTicketsForUser(ticket);
    const [event, tier] = await Promise.all([
      EventModel.findById(ticket.eventId).select("_id pub_id title slug startsAt endsAt status visibility customQuestions").lean(),
      TicketTierModel.findById(ticket.tierId).select("_id pub_id name priceCents").lean(),
    ]);
    const purchaseTickets = tierTickets.map((t) => mapPassTicketPublic(t as Ticket & { checkInCode: string }));
    const primary = purchaseTickets.find((p) => p.id === ticket.pub_id) ?? mapPassTicketPublic(ticket);

    res.json({
      ticket: primary,
      purchase: {
        id: ticket.purchaseId ?? null,
        quantity: purchaseTickets.length,
        tickets: purchaseTickets,
      },
      event: event
        ? {
            id: event.pub_id,
            title: event.title,
            slug: event.slug,
            startsAt: event.startsAt,
            endsAt: event.endsAt,
            status: event.status,
            visibility: event.visibility,
            customQuestions: event.customQuestions,
          }
        : null,
      tier: tier ? { id: tier.pub_id, name: tier.name, priceCents: tier.priceCents } : null,
    });
  }),
);

meTicketsRouter.delete(
  "/:ticketId",
  requireAuth,
  validate({ params: ticketIdParams }),
  asyncHandler(async (req, res) => {
    const { ticketId } = req.params as z.infer<typeof ticketIdParams>;
    const userId = req.authUserId!;
    const ticket = await TicketModel.findOne({ pub_id: ticketId, userId, status: "confirmed" });
    if (!ticket) throw ApiError.notFound("Ticket not found");
    const event = await EventModel.findById(ticket.eventId).lean();
    if (!event) throw ApiError.notFound("Event not found");
    const now = new Date();
    if (event.startsAt <= now) {
      throw ApiError.businessRule("Tickets cannot be cancelled after the event has started");
    }
    const paidCents = ticket.pricePaidCents ?? 0;
    if (paidCents > 0) {
      await creditWalletEventTicketRefund({
        userId,
        amountUSD: tierPriceCentsToUsd(paidCents),
        eventId: ticket.eventId,
        ticketId: ticket.pub_id,
        eventTitle: event.title ?? "Event",
      });
    }
    ticket.status = "cancelled";
    ticket.cancelledAt = new Date();
    await ticket.save();
    res.status(204).send();
  }),
);
