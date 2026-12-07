import type { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  env,
  EventModel,
  newId,
  paginationQuerySchema,
  requireAuth,
  TicketModel,
  TicketTierModel,
  UserModel,
  validate,
} from "../lib/index.js";
import { bookEventTickets } from "../lib/events/book-event-ticket.js";
import { assertNotEventBanned } from "../lib/events/event-moderation.js";
import { ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";

const idParamsEvent = z.object({
  id: z
    .string()
    .regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id")
    .max(64),
});

const tierIdParams = idParamsEvent.extend({
  tierId: z.string().regex(/^ttr_[A-Za-z0-9]+$/, "Invalid tier id").max(64),
});

const createTierBody = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional().default(""),
  priceCents: z.number().int().min(0).max(10_000_000).default(0),
  quantityTotal: z.number().int().min(1).max(500_000),
  sortOrder: z.number().int().optional().default(0),
  isActive: z.boolean().optional().default(true),
  tierKind: z.enum(["standard", "vip", "early_bird", "student", "group"]).optional().default("standard"),
  salesStartAt: z.string().datetime().optional(),
  salesEndAt: z.string().datetime().optional(),
  minPerOrder: z.number().int().min(1).max(50).optional().default(1),
  maxPerOrder: z.number().int().min(1).max(50).optional().default(10),
  visibility: z.enum(["public", "hidden"]).optional().default("public"),
  accessCode: z.string().trim().max(100).optional().default(""),
});

const patchTierBody = z
  .object({
    name: z.string().min(1).max(120).optional(),
    description: z.string().max(2000).optional(),
    priceCents: z.number().int().min(0).max(10_000_000).optional(),
    quantityTotal: z.number().int().min(1).max(500_000).optional(),
    sortOrder: z.number().int().optional(),
    isActive: z.boolean().optional(),
    tierKind: z.enum(["standard", "vip", "early_bird", "student", "group"]).optional(),
    salesStartAt: z.string().datetime().nullable().optional(),
    salesEndAt: z.string().datetime().nullable().optional(),
    minPerOrder: z.number().int().min(1).max(50).optional(),
    maxPerOrder: z.number().int().min(1).max(50).optional(),
    visibility: z.enum(["public", "hidden"]).optional(),
    accessCode: z.string().trim().max(100).optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: "At least one field is required" });

const ticketAttendeeSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  age: z.number().int().min(0).max(120),
  answers: z.record(z.union([z.string(), z.array(z.string())])).optional(),
});

const bookBody = z.object({
  tierId: z.string().regex(/^ttr_[A-Za-z0-9]+$/).max(64),
  attendees: z.array(ticketAttendeeSchema).min(1).max(50),
  promoCode: z.string().trim().toUpperCase().optional(),
});

const checkinsListQuery = paginationQuerySchema.extend({
  tierId: z.string().regex(/^ttr_[A-Za-z0-9]+$/).max(64).optional(),
});

async function requireEventByPubId(pubId: string) {
  const event = await EventModel.findOne({ pub_id: pubId }).lean();
  if (!event) throw ApiError.notFound("Event not found");
  return event;
}

export function mountEventTicketing(router: Router) {
  router.get(
    "/:id/ticket-tiers/catalog",
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const { accessCode } = req.query as { accessCode?: string };
      const event = await requireEventByPubId(eventPubId);
      if (event.status !== "published") throw ApiError.notFound("Event not found");

      const allRows = await TicketTierModel.find({ eventId: event._id, isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
      const rows = allRows.filter(t => t.visibility !== "hidden" || (accessCode && t.accessCode === accessCode));
      const soldAgg = await TicketModel.aggregate<{ _id: Types.ObjectId; sold: number }>([
        { $match: { eventId: event._id, status: "confirmed" } },
        { $group: { _id: "$tierId", sold: { $sum: 1 } } },
      ]);
      const soldByTier = new Map(soldAgg.map((s) => [String(s._id), s.sold]));
      res.json({
        data: rows.map((t) => {
          const sold = soldByTier.get(String(t._id)) ?? 0;
          const remaining = Math.max(0, t.quantityTotal - sold);
          return {
            id: t.pub_id,
            pub_id: t.pub_id,
            eventId: event.pub_id,
            name: t.name,
            description: t.description,
            priceCents: t.priceCents,
            quantityTotal: t.quantityTotal,
            sortOrder: t.sortOrder,
            isActive: t.isActive,
            tierKind: t.tierKind,
            salesStartAt: t.salesStartAt,
            salesEndAt: t.salesEndAt,
            minPerOrder: t.minPerOrder,
            maxPerOrder: t.maxPerOrder,
            visibility: t.visibility,
            sold,
            remaining,
          };
        }),
      });
    }),
  );

  router.get(
    "/:id/ticket-tiers",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
      const rows = await TicketTierModel.find({ eventId: event._id }).sort({ sortOrder: 1 }).lean();
      const soldAgg = await TicketModel.aggregate<{ _id: Types.ObjectId; sold: number }>([
        { $match: { eventId: event._id, status: "confirmed" } },
        { $group: { _id: "$tierId", sold: { $sum: 1 } } },
      ]);
      const soldByTier = new Map(soldAgg.map((s) => [String(s._id), s.sold]));
      res.json({
        data: rows.map((t) => ({
          ...t,
          id: t.pub_id,
          soldConfirmed: soldByTier.get(String(t._id)) ?? 0,
        })),
      });
    }),
  );

  router.post(
    "/:id/ticket-tiers",
    requireAuth,
    validate({ params: idParamsEvent, body: createTierBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof createTierBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId });
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const doc = await TicketTierModel.create({
        eventId: event._id,
        name: body.name,
        description: body.description ?? "",
        priceCents: body.priceCents,
        quantityTotal: body.quantityTotal,
        sortOrder: body.sortOrder,
        isActive: body.isActive,
        tierKind: body.tierKind,
        salesStartAt: body.salesStartAt ? new Date(body.salesStartAt) : undefined,
        salesEndAt: body.salesEndAt ? new Date(body.salesEndAt) : undefined,
        minPerOrder: body.minPerOrder,
        maxPerOrder: body.maxPerOrder,
        visibility: body.visibility,
        accessCode: body.accessCode,
      });
      res.status(201).json(doc);
    }),
  );

  router.patch(
    "/:id/ticket-tiers/:tierId",
    requireAuth,
    validate({ params: tierIdParams, body: patchTierBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId, tierId } = req.params as z.infer<typeof tierIdParams>;
      const body = req.body as z.infer<typeof patchTierBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
      const tier = await TicketTierModel.findOne({ pub_id: tierId, eventId: event._id });
      if (!tier) throw ApiError.notFound("Tier not found");
      const sold = await TicketModel.countDocuments({ tierId: tier._id, status: "confirmed" });
      if (body.quantityTotal !== undefined && body.quantityTotal < sold) {
        throw ApiError.badRequest(`quantityTotal cannot be below sold count (${sold})`);
      }
      if (body.priceCents !== undefined) {
        if (sold > 0 && body.priceCents !== tier.priceCents) {
          throw ApiError.badRequest("Cannot change ticket price after tickets have been sold for this tier");
        }
        tier.priceCents = body.priceCents;
      }
      if (body.name !== undefined) tier.name = body.name;
      if (body.description !== undefined) tier.description = body.description;
      if (body.quantityTotal !== undefined) tier.quantityTotal = body.quantityTotal;
      if (body.sortOrder !== undefined) tier.sortOrder = body.sortOrder;
      if (body.isActive !== undefined) tier.isActive = body.isActive;
      if (body.tierKind !== undefined) tier.tierKind = body.tierKind;
      if (body.salesStartAt !== undefined) tier.salesStartAt = body.salesStartAt ? new Date(body.salesStartAt) : null;
      if (body.salesEndAt !== undefined) tier.salesEndAt = body.salesEndAt ? new Date(body.salesEndAt) : null;
      if (body.minPerOrder !== undefined) tier.minPerOrder = body.minPerOrder;
      if (body.maxPerOrder !== undefined) tier.maxPerOrder = body.maxPerOrder;
      if (body.visibility !== undefined) tier.visibility = body.visibility;
      if (body.accessCode !== undefined) tier.accessCode = body.accessCode;

      if (tier.minPerOrder && tier.maxPerOrder && tier.minPerOrder > tier.maxPerOrder) {
        throw ApiError.badRequest("minPerOrder cannot be greater than maxPerOrder");
      }

      if (tier.salesStartAt && tier.salesEndAt && tier.salesEndAt <= tier.salesStartAt) {
        throw ApiError.badRequest("salesEndAt must be after salesStartAt");
      }

      await tier.save();
      res.json(tier);
    }),
  );

  router.delete(
    "/:id/ticket-tiers/:tierId",
    requireAuth,
    validate({ params: tierIdParams }),
    asyncHandler(async (req, res) => {
      const { id: eventId, tierId } = req.params as z.infer<typeof tierIdParams>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
      const tier = await TicketTierModel.findOne({ pub_id: tierId, eventId: event._id });
      if (!tier) throw ApiError.notFound("Tier not found");
      const sold = await TicketModel.countDocuments({ tierId: tier._id, status: "confirmed" });
      if (sold > 0) throw ApiError.businessRule("Cannot delete a tier that has confirmed tickets");
      await TicketTierModel.deleteOne({ _id: tier._id });
      res.status(204).send();
    }),
  );

  router.post(
    "/:id/tickets/book",
    requireAuth,
    validate({ params: idParamsEvent, body: bookBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const { tierId, attendees } = req.body as z.infer<typeof bookBody>;
      const userId = req.authUserId!;

      const { tickets } = await bookEventTickets({
        userId,
        eventId,
        tierId,
        useWallet: true,
        attendees,
      });

      res.status(201).json({ tickets });
    }),
  );

  router.get(
    "/:id/ticket-checkins",
    requireAuth,
    validate({ params: idParamsEvent, query: checkinsListQuery }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as z.infer<typeof checkinsListQuery>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const match: Record<string, unknown> = {
        eventId: event._id,
        status: "confirmed",
        checkedInAt: { $exists: true, $ne: null },
      };
      if (q.tierId) {
        const tier = await TicketTierModel.findOne({ pub_id: q.tierId, eventId: event._id }).select("_id").lean();
        if (!tier) throw ApiError.notFound("Tier not found");
        match.tierId = tier._id;
      }

      const userColl = UserModel.collection.name;
      const [rows, total] = await Promise.all([
        TicketModel.aggregate<{
          _id: string;
          tierId: string;
          userId: string;
          checkedInAt: Date;
          name?: string;
          avatarUrl?: string;
        }>([
          { $match: match },
          { $sort: { checkedInAt: -1 } },
          { $skip: (q.page - 1) * q.pageSize },
          { $limit: q.pageSize },
          {
            $lookup: {
              from: userColl,
              localField: "userId",
              foreignField: "_id",
              as: "u",
            },
          },
          { $unwind: { path: "$u", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 1,
              tierId: 1,
              userId: 1,
              checkedInAt: 1,
              name: "$u.name",
              avatarUrl: "$u.avatarUrl",
            },
          },
        ]),
        TicketModel.countDocuments(match),
      ]);
      res.json({ data: rows, meta: buildPaginationMeta(q.page, q.pageSize, total) });
    }),
  );

  router.get(
    "/:id/ticket-sales",
    requireAuth,
    validate({ params: idParamsEvent, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as { page: number; pageSize: number };
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const tiers = await TicketTierModel.find({ eventId: event._id }).sort({ sortOrder: 1 }).lean();
      const soldAgg = await TicketModel.aggregate<{
        _id: Types.ObjectId;
        confirmed: number;
        cancelled: number;
        checkedIn: number;
      }>([
        { $match: { eventId: event._id } },
        {
          $group: {
            _id: "$tierId",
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
      ]);
      const byTier = new Map(soldAgg.map((r) => [String(r._id), r]));

      const data = tiers.map((t) => {
        const s = byTier.get(String(t._id));
        const confirmed = s?.confirmed ?? 0;
        return {
          tierId: t.pub_id,
          name: t.name,
          priceCents: t.priceCents,
          quantityTotal: t.quantityTotal,
          confirmed,
          cancelled: s?.cancelled ?? 0,
          checkedIn: s?.checkedIn ?? 0,
          revenueCents: confirmed * t.priceCents,
        };
      });

      const total = data.length;
      const slice = data.slice((q.page - 1) * q.pageSize, (q.page - 1) * q.pageSize + q.pageSize);
      res.json({
        eventId,
        data: slice,
        meta: buildPaginationMeta(q.page, q.pageSize, total),
      });
    }),
  );
}
