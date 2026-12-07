import type { Types } from "mongoose";
import {
  BrandPartnershipModel,
  CampaignModel,
  EventModel,
  HireModel,
  SponsorshipRequestModel,
  TicketModel,
} from "../models/index.js";
import type { OwnerScope } from "../events/event-organizer.js";

function eventOwnerFilter(scope: OwnerScope): Record<string, string> {
  return scope.kind === "brand" ? { ownerBrandId: scope.brandId } : { ownerCreatorId: scope.creatorId };
}

function scopeEntityFilter(scope: OwnerScope): Record<string, Types.ObjectId> {
  return scope.kind === "brand" ? { brandId: scope.brandOid } : { creatorId: scope.creatorOid };
}

async function aggregateEvents(scope: OwnerScope) {
  const eventFilter = eventOwnerFilter(scope);

  const [eventStatusRows, ticketAgg, upcomingEvents] = await Promise.all([
    EventModel.aggregate<{ _id: string; n: number }>([
      { $match: eventFilter },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]),
    TicketModel.aggregate<{ sold: number; revenueCents: number; checkedIn: number }>([
      { $match: { status: "confirmed" } },
      {
        $lookup: {
          from: EventModel.collection.name,
          localField: "eventId",
          foreignField: "_id",
          as: "ev",
        },
      },
      { $unwind: "$ev" },
      {
        $match:
          scope.kind === "brand"
            ? { "ev.ownerBrandId": scope.brandId }
            : { "ev.ownerCreatorId": scope.creatorId },
      },
      {
        $group: {
          _id: null,
          sold: { $sum: 1 },
          revenueCents: { $sum: { $ifNull: ["$pricePaidCents", 0] } },
          checkedIn: {
            $sum: { $cond: [{ $ne: [{ $ifNull: ["$checkedInAt", null] }, null] }, 1, 0] },
          },
        },
      },
    ]),
    EventModel.find({ ...eventFilter, status: "published", startsAt: { $gte: new Date() } })
      .sort({ startsAt: 1 })
      .limit(8)
      .select("_id title startsAt status")
      .lean(),
  ]);

  const byStatus: Record<string, number> = { draft: 0, published: 0, cancelled: 0 };
  for (const r of eventStatusRows) byStatus[r._id] = r.n;
  const t = ticketAgg[0] ?? { sold: 0, revenueCents: 0, checkedIn: 0 };

  return {
    byStatus,
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    ticketsSold: t.sold,
    revenueCents: t.revenueCents,
    checkedIn: t.checkedIn,
    checkInRatePct: t.sold > 0 ? Math.round((t.checkedIn / t.sold) * 1000) / 10 : null,
    upcoming: upcomingEvents.map((e) => ({
      id: e._id,
      title: e.title,
      startsAt: e.startsAt?.toISOString() ?? new Date().toISOString(),
      status: e.status,
    })),
  };
}

async function aggregateCampaigns(brandOid: Types.ObjectId) {
  const [statusRows, spendAgg, hireCount] = await Promise.all([
    CampaignModel.aggregate<{ _id: string; n: number }>([
      { $match: { brandId: brandOid } },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]),
    CampaignModel.aggregate<{ total: number }>([
      { $match: { brandId: brandOid } },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$spentUSD", 0] } } } },
    ]),
    HireModel.countDocuments({ brandId: brandOid }),
  ]);
  const byStatus: Record<string, number> = {};
  for (const r of statusRows) byStatus[r._id] = r.n;
  return {
    byStatus,
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    totalSpendUSD: spendAgg[0]?.total ?? 0,
    hires: hireCount,
    funnel: {
      live: byStatus.live ?? 0,
      inProgress: byStatus["in-progress"] ?? 0,
      completed: byStatus.completed ?? 0,
    },
  };
}

async function aggregateSponsorship(scope: OwnerScope) {
  const match = scopeEntityFilter(scope);

  const [statusRows, paidAgg] = await Promise.all([
    SponsorshipRequestModel.aggregate<{ _id: string; n: number }>([
      { $match: match },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]),
    SponsorshipRequestModel.aggregate<{ total: number; count: number }>([
      { $match: { ...match, status: "accepted" } },
      { $group: { _id: null, total: { $sum: "$amountUSD" }, count: { $sum: 1 } } },
    ]),
  ]);

  const byStatus: Record<string, number> = {
    pending: 0,
    accepted: 0,
    declined: 0,
    cancelled: 0,
  };
  for (const r of statusRows) byStatus[r._id] = r.n;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const paid = paidAgg[0] ?? { total: 0, count: 0 };
  const responded = (byStatus.accepted ?? 0) + (byStatus.declined ?? 0);

  return {
    role: scope.kind,
    byStatus,
    total,
    pending: byStatus.pending ?? 0,
    accepted: byStatus.accepted ?? 0,
    declined: byStatus.declined ?? 0,
    cancelled: byStatus.cancelled ?? 0,
    paidUSD: paid.total,
    acceptedCount: paid.count,
    acceptanceRatePct: responded > 0 ? Math.round(((byStatus.accepted ?? 0) / responded) * 1000) / 10 : null,
  };
}

async function aggregatePartnerships(scope: OwnerScope) {
  const match = scopeEntityFilter(scope);

  const [statusRows, valueAgg, typeRows] = await Promise.all([
    BrandPartnershipModel.aggregate<{ _id: string; n: number }>([
      { $match: match },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]),
    BrandPartnershipModel.aggregate<{ total: number }>([
      { $match: { ...match, status: { $in: ["active", "paused"] } } },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$amountUSD", 0] } } } },
    ]),
    BrandPartnershipModel.aggregate<{ _id: string; n: number }>([
      { $match: match },
      { $group: { _id: "$partnershipType", n: { $sum: 1 } } },
    ]),
  ]);

  const byStatus: Record<string, number> = {
    pending: 0,
    active: 0,
    paused: 0,
    ended: 0,
  };
  for (const r of statusRows) byStatus[r._id] = r.n;

  const byType: Record<string, number> = {};
  for (const r of typeRows) byType[r._id] = r.n;

  return {
    byStatus,
    byType,
    total: Object.values(byStatus).reduce((a, b) => a + b, 0),
    active: byStatus.active ?? 0,
    pending: byStatus.pending ?? 0,
    activeValueUSD: valueAgg[0]?.total ?? 0,
  };
}

export async function buildAnalyticsDashboard(scope: OwnerScope) {
  const [events, sponsorship, partnerships] = await Promise.all([
    aggregateEvents(scope),
    aggregateSponsorship(scope),
    aggregatePartnerships(scope),
  ]);

  const campaigns = scope.kind === "brand" ? await aggregateCampaigns(scope.brandOid) : null;

  const unifiedFunnel = {
    eventsPublished: events.byStatus.published ?? 0,
    ticketsSold: events.ticketsSold,
    eventRevenueCents: events.revenueCents,
    campaignSpendUSD: campaigns?.totalSpendUSD ?? null,
    campaignHires: campaigns?.hires ?? null,
    sponsorshipAccepted: sponsorship.accepted,
    sponsorshipPaidUSD: sponsorship.paidUSD,
    partnershipsActive: partnerships.active,
  };

  return {
    owner: { kind: scope.kind, id: scope.kind === "brand" ? scope.brandId : scope.creatorId },
    overview: {
      eventsTotal: events.total,
      ticketsSold: events.ticketsSold,
      eventRevenueCents: events.revenueCents,
      campaignsLive: campaigns?.funnel.live ?? null,
      sponsorshipPending: sponsorship.pending,
      partnershipsActive: partnerships.active,
    },
    events,
    campaigns,
    sponsorship,
    partnerships,
    unifiedFunnel,
  };
}

/** Legacy shape for GET /overview */
export async function buildOrganizerOverview(scope: OwnerScope) {
  const dash = await buildAnalyticsDashboard(scope);
  return {
    owner: dash.owner,
    events: dash.events,
    campaigns: dash.campaigns,
    unifiedFunnel: dash.unifiedFunnel,
  };
}
