import type { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  EventAttendeeModel,
  EventLiveUpdateModel,
  EventModel,
  EventScannerTokenModel,
  buildPaginationMeta,
  paginationQuerySchema,
  optionalAuth,
  requireAuth,
  TicketModel,
  validate,
} from "../lib/index.js";
import {
  assertEventCheckInAccess,
  generateScannerPlainToken,
  hashEventScannerToken,
  performTicketCheckIn,
  previewTicketFromQr,
  scannerTokenFromRequest,
  touchScannerTokenLastUsed,
} from "../lib/events/event-check-in.js";
import { ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";

const idParamsEvent = z.object({
  id: z
    .string()
    .regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id")
    .max(64),
});

const scannerTokenIdParams = idParamsEvent.extend({
  tokenId: z.string().regex(/^est_[A-Za-z0-9]+$/).max(64),
});

const createScannerBody = z.object({
  label: z.string().min(1).max(120),
  expiresAt: z.string().datetime().optional(),
});

const checkInBody = z
  .object({
    qrPayload: z.string().min(12).max(2048).transform((s) => s.trim()).optional(),
    ticketId: z.string().regex(/^tix_[A-Za-z0-9]+$/).max(64).optional(),
  })
  .refine((b) => Boolean(b.qrPayload || b.ticketId), { message: "qrPayload or ticketId is required" });

export function mountEventScanner(router: Router) {
  router.get(
    "/:id/live-updates",
    requireAuth,
    validate({ params: idParamsEvent, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as { page: number; pageSize: number };
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const filter = { eventId: event._id };
      const [data, total] = await Promise.all([
        EventLiveUpdateModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((q.page - 1) * q.pageSize)
          .limit(q.pageSize)
          .lean(),
        EventLiveUpdateModel.countDocuments(filter),
      ]);
      res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
    }),
  );

  router.get(
    "/:id/attendance-stats",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const [rsvpRows, ticketRows] = await Promise.all([
        EventAttendeeModel.aggregate<{ _id: string; n: number }>([
          { $match: { eventId: event._id } },
          { $group: { _id: "$response", n: { $sum: 1 } } },
        ]),
        TicketModel.aggregate<{ confirmed: number; cancelled: number; checkedIn: number }>([
          { $match: { eventId: event._id } },
          {
            $group: {
              _id: null,
              confirmed: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
              cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
              checkedIn: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ["$status", "confirmed"] },
                        { $ne: [{ $ifNull: ["$checkedInAt", null] }, null] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ]),
      ]);

      const rsvp = { going: 0, maybe: 0, declined: 0, total: 0 };
      for (const r of rsvpRows) {
        if (r._id === "going") rsvp.going = r.n;
        else if (r._id === "maybe") rsvp.maybe = r.n;
        else if (r._id === "declined") rsvp.declined = r.n;
        rsvp.total += r.n;
      }

      const t = ticketRows[0] ?? { confirmed: 0, cancelled: 0, checkedIn: 0 };
      res.json({
        eventId: eventPubId,
        eventStatus: event.status,
        rsvp,
        tickets: {
          confirmed: t.confirmed,
          cancelled: t.cancelled,
          checkedIn: t.checkedIn,
          notCheckedIn: Math.max(0, t.confirmed - t.checkedIn),
        },
      });
    }),
  );

  router.get(
    "/:id/attendee-counts",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const [rsvpRows, ticketRows] = await Promise.all([
        EventAttendeeModel.aggregate<{ _id: string; n: number }>([
          { $match: { eventId: event._id } },
          { $group: { _id: "$response", n: { $sum: 1 } } },
        ]),
        TicketModel.aggregate<{ confirmed: number; checkedIn: number }>([
          { $match: { eventId: event._id, status: "confirmed" } },
          {
            $group: {
              _id: null,
              confirmed: { $sum: 1 },
              checkedIn: {
                $sum: {
                  $cond: [
                    { $ne: [{ $ifNull: ["$checkedInAt", null] }, null] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ]),
      ]);

      const rsvp = { going: 0, maybe: 0, total: 0 };
      for (const r of rsvpRows) {
        if (r._id === "going") rsvp.going = r.n;
        else if (r._id === "maybe") rsvp.maybe = r.n;
        rsvp.total += r.n;
      }

      const t = ticketRows[0] ?? { confirmed: 0, checkedIn: 0 };
      res.json({
        eventId: eventPubId,
        eventStatus: event.status,
        rsvp,
        tickets: {
          confirmed: t.confirmed,
          checkedIn: t.checkedIn,
          notCheckedIn: Math.max(0, t.confirmed - t.checkedIn),
        },
      });
    }),
  );

  router.post(
    "/:id/scanner-tokens",
    requireAuth,
    validate({ params: idParamsEvent, body: createScannerBody }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof createScannerBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
      if (!req.authUserId) throw ApiError.unauthorized();

      const plain = generateScannerPlainToken();
      const doc = await EventScannerTokenModel.create({
        eventId: event._id,
        label: body.label,
        tokenHash: hashEventScannerToken(plain),
        createdByUserId: req.authUserId,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
      });

      res.status(201).json({
        token: plain,
        scanner: serializeScannerToken(doc.toObject(), eventPubId),
        hint: "Store this token securely. It is shown only once. Send it as header X-Event-Scanner-Token on check-in requests.",
      });
    }),
  );

  router.get(
    "/:id/scanner-tokens",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const rows = await EventScannerTokenModel.find({ eventId: event._id })
        .select("-tokenHash")
        .sort({ createdAt: -1 })
        .lean();
      res.json({ data: rows.map((row) => serializeScannerToken(row, eventPubId)) });
    }),
  );

  router.delete(
    "/:id/scanner-tokens/:tokenId",
    requireAuth,
    validate({ params: scannerTokenIdParams }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId, tokenId } = req.params as z.infer<typeof scannerTokenIdParams>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const doc = await EventScannerTokenModel.findOneAndUpdate(
        { pub_id: tokenId, eventId: event._id, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } },
        { new: true },
      );
      if (!doc) throw ApiError.notFound("Scanner token not found");
      res.status(204).send();
    }),
  );

  router.get(
    "/:id/scanner-session",
    optionalAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event) throw ApiError.notFound("Event not found");
      if (event.status === "cancelled") {
        throw ApiError.businessRule("Cannot check in tickets for a cancelled event");
      }
      const via = await assertEventCheckInAccess(req, event._id, event);
      res.json({
        via,
        event: {
          id: event.pub_id,
          title: event.title,
          startsAt: event.startsAt,
          status: event.status,
        },
      });
    }),
  );

  router.post(
    "/:id/tickets/check-in/preview",
    optionalAuth,
    validate({ params: idParamsEvent, body: z.object({ qrPayload: z.string().min(12).max(2048).transform((s) => s.trim()) }) }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const { qrPayload } = req.body as { qrPayload: string };

      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event) throw ApiError.notFound("Event not found");
      if (event.status === "cancelled") {
        throw ApiError.businessRule("Cannot check in tickets for a cancelled event");
      }

      await assertEventCheckInAccess(req, event._id, event);
      const preview = await previewTicketFromQr(event._id, qrPayload, event.customQuestions);
      res.json(preview);
    }),
  );

  router.post(
    "/:id/tickets/check-in",
    optionalAuth,
    validate({ params: idParamsEvent, body: checkInBody }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const { qrPayload, ticketId } = req.body as z.infer<typeof checkInBody>;

      const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
      if (!event) throw ApiError.notFound("Event not found");
      if (event.status === "cancelled") {
        throw ApiError.businessRule("Cannot check in tickets for a cancelled event");
      }

      const via = await assertEventCheckInAccess(req, event._id, event);
      const result = await performTicketCheckIn(event._id, { qrPayload, ticketId });
      if (via === "scanner") {
        const plain = scannerTokenFromRequest(req);
        if (plain) await touchScannerTokenLastUsed(event._id, plain);
      }
      res.status(200).json({
        ...result,
        checkedInVia: via,
      });
    }),
  );
}

function serializeScannerToken(
  doc: {
    pub_id: string;
    label: string;
    createdByUserId?: unknown;
    lastUsedAt?: Date | null;
    revokedAt?: Date | null;
    expiresAt?: Date | null;
    createdAt?: Date;
  },
  eventPubId: string,
) {
  return {
    id: doc.pub_id,
    _id: doc.pub_id,
    eventId: eventPubId,
    label: doc.label,
    createdByUserId: doc.createdByUserId != null ? String(doc.createdByUserId) : undefined,
    lastUsedAt: doc.lastUsedAt ?? undefined,
    revokedAt: doc.revokedAt ?? undefined,
    expiresAt: doc.expiresAt ?? undefined,
    createdAt: doc.createdAt,
  };
}
