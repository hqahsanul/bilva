import type { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  EventModel,
  requireAuth,
  validate,
} from "../lib/index.js";
import {
  aggregateEventAttendance,
  aggregateEventTicketSalesByTier,
  aggregateEventTicketSalesTimeseries,
} from "../lib/events/event-analytics.js";
import { EventViewModel } from "../lib/models/event-view.model.js";
import { TicketModel } from "../lib/models/ticket.model.js";
import { ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";

const idParamsEvent = z.object({
  id: z.string().regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id").max(64),
});

const timeseriesQuery = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  granularity: z.enum(["day", "week"]).default("day"),
  days: z.coerce.number().min(1).max(365).default(30),
});

async function requireEventOrganizer(eventId: string, user: { sub: string; role: string }) {
  const scope = await resolveOwnerScope(user);
  const event = await EventModel.findById(eventId).lean();
  if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
  return event;
}

export function mountEventAnalytics(router: Router) {
  router.get(
    "/:id/analytics/dashboard",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const event = await requireEventOrganizer(eventId, req.user!);
      const [attendance, tiers, pageViews, cancelledTickets] = await Promise.all([
        aggregateEventAttendance(eventId),
        aggregateEventTicketSalesByTier(eventId),
        EventViewModel.countDocuments({ eventId }),
        TicketModel.find({ eventId, status: "cancelled" }).lean(),
      ]);

      const totalCapacity = tiers.reduce((sum, t) => sum + (t.quantityTotal ?? 0), 0);
      const ticketsSold = tiers.reduce((sum, t) => sum + t.confirmed, 0);
      const conversionRate = pageViews > 0 ? (ticketsSold / pageViews) * 100 : null;

      const refundedTicketsCount = cancelledTickets.length;
      const refundedRevenueCents = cancelledTickets.reduce((sum, t) => sum + (t.pricePaidCents || 0), 0);

      res.json({
        event: {
          id: event._id,
          title: event.title,
          status: event.status,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
        },
        summary: {
          ticketsSold,
          totalCapacity: totalCapacity || null,
          capacityUsedPct:
            totalCapacity > 0 ? Math.round((ticketsSold / totalCapacity) * 1000) / 10 : null,
          revenueCents: attendance.tickets.revenueCents,
          checkInRatePct: attendance.attendanceRate,
          pageViews,
          conversionRatePct: conversionRate !== null ? Math.round(conversionRate * 10) / 10 : null,
          refundedTickets: refundedTicketsCount,
          refundedRevenueCents,
        },
        attendance,
        tiers,
        funnel: {
          rsvpGoing: attendance.rsvp.going,
          rsvpMaybe: attendance.rsvp.maybe,
          ticketsConfirmed: attendance.tickets.confirmed,
          checkedIn: attendance.tickets.checkedIn,
        },
      });
    }),
  );

  router.get(
    "/:id/analytics/ticket-sales/timeseries",
    requireAuth,
    validate({ params: idParamsEvent, query: timeseriesQuery }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as z.infer<typeof timeseriesQuery>;
      await requireEventOrganizer(eventId, req.user!);

      const to = q.to ? new Date(q.to) : new Date();
      const from = q.from ? new Date(q.from) : new Date(to.getTime() - q.days * 24 * 60 * 60 * 1000);
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        throw ApiError.badRequest("Invalid from/to date");
      }
      if (from > to) throw ApiError.badRequest("from must be before to");

      const series = await aggregateEventTicketSalesTimeseries(eventId, {
        from,
        to,
        granularity: q.granularity,
      });

      const totals = series.reduce(
        (acc, row) => {
          acc.ticketsSold += row.ticketsSold;
          acc.cancellations += row.cancellations;
          acc.revenueCents += row.revenueCents;
          return acc;
        },
        { ticketsSold: 0, cancellations: 0, revenueCents: 0 },
      );

      res.json({
        eventId,
        from: from.toISOString(),
        to: to.toISOString(),
        granularity: q.granularity,
        totals,
        series,
      });
    }),
  );
}
