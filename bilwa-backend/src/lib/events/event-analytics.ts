import { EventAttendeeModel } from "../models/event-attendee.model.js";
import { TicketModel } from "../models/ticket.model.js";
import { TicketTierModel } from "../models/ticket-tier.model.js";

export type TicketSalesGranularity = "day" | "week";

export async function aggregateEventAttendance(eventId: string) {
  const [rsvpRows, ticketRows, networkingOptIn] = await Promise.all([
    EventAttendeeModel.aggregate<{ _id: string; n: number }>([
      { $match: { eventId } },
      { $group: { _id: "$response", n: { $sum: 1 } } },
    ]),
    TicketModel.aggregate<{ confirmed: number; cancelled: number; checkedIn: number; revenueCents: number }>([
      { $match: { eventId } },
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
          revenueCents: {
            $sum: {
              $cond: [
                { $eq: ["$status", "confirmed"] },
                { $ifNull: ["$pricePaidCents", 0] },
                0,
              ],
            },
          },
        },
      },
    ]),
    EventAttendeeModel.countDocuments({ eventId, networkingOptIn: true }),
  ]);

  const rsvp = { going: 0, maybe: 0, declined: 0, total: 0 };
  for (const r of rsvpRows) {
    if (r._id === "going") rsvp.going = r.n;
    else if (r._id === "maybe") rsvp.maybe = r.n;
    else if (r._id === "declined") rsvp.declined = r.n;
    rsvp.total += r.n;
  }

  const t = ticketRows[0] ?? { confirmed: 0, cancelled: 0, checkedIn: 0, revenueCents: 0 };
  return {
    rsvp,
    tickets: {
      confirmed: t.confirmed,
      cancelled: t.cancelled,
      checkedIn: t.checkedIn,
      notCheckedIn: Math.max(0, t.confirmed - t.checkedIn),
      revenueCents: t.revenueCents,
    },
    networkingOptIn,
    attendanceRate:
      t.confirmed > 0 ? Math.round((t.checkedIn / t.confirmed) * 1000) / 10 : null,
  };
}

export async function aggregateEventTicketSalesByTier(eventId: string) {
  const tiers = await TicketTierModel.find({ eventId }).sort({ sortOrder: 1 }).lean();
  const soldAgg = await TicketModel.aggregate<{
    _id: string;
    confirmed: number;
    cancelled: number;
    checkedIn: number;
    revenueCents: number;
  }>([
    { $match: { eventId } },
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
        revenueCents: {
          $sum: {
            $cond: [
              { $eq: ["$status", "confirmed"] },
              { $ifNull: ["$pricePaidCents", 0] },
              0,
            ],
          },
        },
      },
    },
  ]);
  const byTier = new Map(soldAgg.map((r) => [String(r._id), r]));

  return tiers.map((t) => {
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
      revenueCents: s?.revenueCents ?? confirmed * t.priceCents,
      sellThroughPct:
        t.quantityTotal > 0 ? Math.round((confirmed / t.quantityTotal) * 1000) / 10 : null,
    };
  });
}

function dateTruncExpr(granularity: TicketSalesGranularity) {
  if (granularity === "week") {
    return {
      $dateToString: {
        format: "%Y-%m-%d",
        date: {
          $dateSubtract: {
            startDate: "$createdAt",
            unit: "day",
            amount: { $mod: [{ $dayOfWeek: "$createdAt" }, 7] },
          },
        },
      },
    };
  }
  return { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } };
}

export async function aggregateEventTicketSalesTimeseries(
  eventId: string,
  opts: { from: Date; to: Date; granularity: TicketSalesGranularity },
) {
  const rows = await TicketModel.aggregate<{
    _id: string;
    ticketsSold: number;
    revenueCents: number;
    cancellations: number;
  }>([
    {
      $match: {
        eventId,
        createdAt: { $gte: opts.from, $lte: opts.to },
      },
    },
    {
      $group: {
        _id: dateTruncExpr(opts.granularity),
        ticketsSold: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
        cancellations: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
        revenueCents: {
          $sum: {
            $cond: [
              { $eq: ["$status", "confirmed"] },
              { $ifNull: ["$pricePaidCents", 0] },
              0,
            ],
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return rows.map((r) => ({
    period: r._id,
    ticketsSold: r.ticketsSold,
    cancellations: r.cancellations,
    revenueCents: r.revenueCents,
  }));
}
