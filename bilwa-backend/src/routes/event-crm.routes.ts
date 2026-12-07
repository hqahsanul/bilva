import type { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  EventModel,
  requireAuth,
  TicketModel,
  TicketTierModel,
  UserModel,
  validate,
  buildPaginationMeta,
  paginationQuerySchema,
} from "../lib/index.js";
import { resolveEventAccess } from "../lib/events/event-organizer.js";

const idParamsEvent = z.object({
  id: z.string().regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id").max(64),
});

const ticketParams = idParamsEvent.extend({
  ticketId: z.string().regex(/^tix_[A-Za-z0-9]+$/, "Invalid ticket id").max(64),
});

const patchTicketBody = z.object({
  notes: z.string().max(2000).nullable().optional(),
  vipTag: z.boolean().optional(),
}).refine((b) => Object.keys(b).length > 0, { message: "At least one field is required" });

const crmQuery = paginationQuerySchema.extend({
  q: z.string().max(120).optional(),
});

export function mountEventCrm(router: Router) {
  router.get(
    "/:id/attendees/crm",
    requireAuth,
    validate({ params: idParamsEvent, query: crmQuery }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as z.infer<typeof crmQuery>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");

      const access = await resolveEventAccess(event, req.user!);
      if (!access.canEdit && !access.isScanner) throw ApiError.forbidden("Access denied");

      const match: Record<string, unknown> = { eventId: event._id };
      if (q.q) {
        match.holderFullName = { $regex: q.q.trim(), $options: "i" };
      }

      const [tickets, total] = await Promise.all([
        TicketModel.find(match)
          .sort({ createdAt: -1 })
          .skip((q.page - 1) * q.pageSize)
          .limit(q.pageSize)
          .lean(),
        TicketModel.countDocuments(match),
      ]);

      const userIds = [...new Set(tickets.map((t) => t.userId))];
      const tierIds = [...new Set(tickets.map((t) => t.tierId))];

      const [users, tiers] = await Promise.all([
        UserModel.find({ _id: { $in: userIds } }).select("name email handle avatarUrl pub_id").lean(),
        TicketTierModel.find({ _id: { $in: tierIds } }).select("name").lean(),
      ]);

      const userMap = new Map(users.map((u) => [String(u._id), u]));
      const tierMap = new Map(tiers.map((t) => [String(t._id), t.name]));

      res.json({
        data: tickets.map((t) => ({
          _id: t._id,
          id: t.pub_id,
          status: t.status,
          checkedInAt: t.checkedInAt,
          createdAt: (t as any).createdAt,
          pricePaidCents: t.pricePaidCents,
          holderFullName: t.holderFullName,
          holderAge: t.holderAge,
          notes: t.notes,
          vipTag: t.vipTag,
          purchaseId: t.purchaseId,
          user: userMap.get(String(t.userId)) || null,
          tierName: tierMap.get(String(t.tierId)) || "Unknown",
          customAnswers: t.customAnswers,
        })),
        meta: buildPaginationMeta(q.page, q.pageSize, total),
      });
    }),
  );

  router.patch(
    "/:id/tickets/:ticketId",
    requireAuth,
    validate({ params: ticketParams, body: patchTicketBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId, ticketId } = req.params as z.infer<typeof ticketParams>;
      const body = req.body as z.infer<typeof patchTicketBody>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");

      const access = await resolveEventAccess(event, req.user!);
      if (!access.canEdit) throw ApiError.forbidden("Only admins can edit ticket notes");

      const ticket = await TicketModel.findOne({ pub_id: ticketId, eventId: event._id });
      if (!ticket) throw ApiError.notFound("Ticket not found");

      if (body.notes !== undefined) ticket.notes = body.notes ?? undefined;
      if (body.vipTag !== undefined) ticket.vipTag = body.vipTag;

      await ticket.save();

      res.json({
        id: ticket.pub_id,
        notes: ticket.notes,
        vipTag: ticket.vipTag,
      });
    }),
  );

  router.get(
    "/:id/attendees/export",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");

      const access = await resolveEventAccess(event, req.user!);
      if (!access.canEdit) throw ApiError.forbidden("Only admins can export data");

      const tickets = await TicketModel.find({ eventId: event._id }).lean();
      const userIds = [...new Set(tickets.map((t) => t.userId))];
      const tierIds = [...new Set(tickets.map((t) => t.tierId))];

      const [users, tiers] = await Promise.all([
        UserModel.find({ _id: { $in: userIds } }).select("name email").lean(),
        TicketTierModel.find({ _id: { $in: tierIds } }).select("name").lean(),
      ]);

      const userMap = new Map(users.map((u) => [String(u._id), u]));
      const tierMap = new Map(tiers.map((t) => [String(t._id), t.name]));

      const csvRows = ["Ticket ID,Purchaser Name,Purchaser Email,Attendee Name,Tier,Status,Checked In,VIP,Notes,Purchase Date"];
      
      for (const t of tickets) {
        const u = userMap.get(String(t.userId));
        const tierName = tierMap.get(String(t.tierId)) || "";
        const purchaserName = u?.name || "";
        const purchaserEmail = u?.email || "";
        const attendeeName = t.holderFullName || "";
        const checkedIn = t.checkedInAt ? "Yes" : "No";
        const vip = t.vipTag ? "Yes" : "No";
        const notes = (t.notes || "").replace(/,/g, " ");
        const date = (t as any).createdAt ? new Date((t as any).createdAt).toISOString() : "";

        csvRows.push(
          `${t.pub_id},"${purchaserName}","${purchaserEmail}","${attendeeName}","${tierName}",${t.status},${checkedIn},${vip},"${notes}",${date}`
        );
      }

      const csvData = csvRows.join("\n");
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="attendees-${event.slug}.csv"`);
      res.status(200).send(csvData);
    }),
  );
}
