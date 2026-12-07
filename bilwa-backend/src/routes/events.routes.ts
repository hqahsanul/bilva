import { Router } from "express";
import { Types } from "mongoose";
import { logger } from "../lib/logger/index.js";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  CreatorModel,
  EventModel,
  EventScannerTokenModel,
  EventLiveUpdateModel,
  EventMediaModel,
  EventReportModel,
  EventAttendeeModel,
  EventBanModel,
  EventViewModel,
  hashEventPrivateAccessCode,
  newId,
  paginationQuerySchema,
  requireAuth,
  TicketModel,
  TicketTierModel,
  UserModel,
  serializeMediaFields,
  serializeMediaFieldsList,
  storedMediaInputSchema,
  validate,
  verifyEventPrivateAccessCode,
} from "../lib/index.js";
import { notifyUser } from "../lib/email/notifyUser.js";
import { joinEventChat, userCanAccessEventChat } from "../lib/events/event-chat.js";
import { assertNotEventBanned } from "../lib/events/event-moderation.js";
import { ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";
import { ThreadModel } from "../lib/models/thread.model.js";
import { mountEventTicketing } from "./event-ticketing.routes.js";
import { mountEventAnnouncements } from "./event-announcements.routes.js";
import { mountEventScanner } from "./event-scanner.routes.js";
import { mountEventOperations } from "./event-operations.routes.js";
import { mountEventAnalytics } from "./event-analytics.routes.js";
import { mountPromoCodes } from "./promo-codes.routes.js";
import { mountEventTeam } from "./event-team.routes.js";
import { mountEventCrm } from "./event-crm.routes.js";

export const eventsRouter = Router();

const slugify = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || `event-${Date.now()}`;

const createBody = z.object({
  title: z.string().min(1).max(200),
  slug: z.string().min(1).max(80).optional(),
  description: z.string().max(20_000).optional().default(""),
  visibility: z.enum(["public", "private"]).default("public"),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional(),
  locationLabel: z.string().max(500).optional(),
  city: z.string().max(120).optional(),
  country: z.string().max(120).optional(),
  category: z.string().max(80).optional(),
  tags: z.array(z.string().max(40)).max(20).optional().default([]),
  bannerUrl: storedMediaInputSchema.optional(),
  sponsorBrandId: z.string().optional(),
  /** Only when `visibility` is `private`; stored as HMAC hash. */
  privateAccessCode: z.string().min(4).max(128).optional(),
  timezone: z.string().max(100).optional().default("UTC"),
})
  .refine((d) => d.visibility !== "public" || d.privateAccessCode === undefined, {
    message: "privateAccessCode is only allowed for private events",
    path: ["privateAccessCode"],
  });

const patchBody = z
  .object({
    title: z.string().min(1).max(200).optional(),
    slug: z.string().min(1).max(80).optional(),
    description: z.string().max(20_000).optional(),
    visibility: z.enum(["public", "private"]).optional(),
    status: z.enum(["draft", "published", "cancelled"]).optional(),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    locationLabel: z.string().max(500).nullable().optional(),
    city: z.string().max(120).nullable().optional(),
    country: z.string().max(120).nullable().optional(),
    category: z.string().max(80).nullable().optional(),
    tags: z.array(z.string().max(40)).max(20).optional(),
    bannerUrl: z.union([z.null(), storedMediaInputSchema]).optional(),
    sponsorBrandId: z.string().nullable().optional(),
    /** Set to a new code (min 4 chars) or `""` to remove gating. */
    privateAccessCode: z.union([z.literal(""), z.string().min(4).max(128)]).optional(),
    timezone: z.string().max(100).optional(),
    facebookPixelId: z.string().max(50).optional(),
    googleAnalyticsId: z.string().max(50).optional(),
    mapUrl: z.union([z.literal(""), z.string().url()]).nullable().optional(),
    brandColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color").optional(),
    customDomain: z.union([z.literal(""), z.string().max(120)]).nullable().optional(),
    hideWatermark: z.boolean().optional(),
    customQuestions: z
      .array(
        z.object({
          id: z.string().min(1),
          type: z.enum(["text", "select", "checkbox"]),
          label: z.string().min(1).max(200),
          required: z.boolean(),
          options: z.array(z.string()).max(20).optional(),
        })
      )
      .max(20)
      .optional(),
    lineup: z
      .array(
        z.object({
          creatorId: z.string().regex(/^cre_[A-Za-z0-9]+$/),
          role: z.string().max(120).optional(),
          sortOrder: z.number().int().optional(),
        }),
      )
      .max(50)
      .optional(),
    sessions: z
      .array(
        z.object({
          id: z.string().optional(),
          title: z.string().min(1).max(200),
          startsAt: z.string().datetime(),
          endsAt: z.string().datetime().optional(),
          locationLabel: z.string().max(500).optional(),
        }),
      )
      .max(30)
      .optional(),
  })
  .refine((b) => Object.keys(b).length > 0, { message: "At least one field is required" });

const organizerListQuery = paginationQuerySchema.extend({
  status: z.enum(["draft", "published", "cancelled", "all"]).optional(),
  category: z.string().optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  q: z.string().max(120).optional(),
});

const browseQuery = paginationQuerySchema.extend({
  category: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
});

const idParams = z.object({
  id: z
    .string()
    .regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id")
    .max(64),
});
const publicSlugParams = z.object({ slug: z.string().min(1).max(120).transform((s) => s.trim().toLowerCase()) });
const publicDomainParams = z.object({ domain: z.string().min(1).max(120).transform((s) => s.trim().toLowerCase()) });

const rsvpBody = z.object({
  response: z.enum(["going", "maybe", "declined"]),
  networkingOptIn: z.boolean().optional(),
});

const attendeesListQuery = paginationQuerySchema.extend({
  response: z.enum(["going", "maybe", "declined"]).optional(),
});

function assertEventAcceptsRsvp(event: { status: string }) {
  if (event.status !== "published") {
    throw ApiError.businessRule("RSVP is only available for published events");
  }
}

function firstQueryString(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (Array.isArray(v)) {
    const s = v[0];
    return typeof s === "string" && s.length > 0 ? s.slice(0, 128) : undefined;
  }
  return typeof v === "string" && v.length > 0 ? v.slice(0, 128) : undefined;
}

type EventDocLike = Record<string, unknown> & {
  _id: Types.ObjectId;
  pub_id: string;
  privateAccessCodeHash?: string | null;
};

function redactEventForClient<T extends EventDocLike>(doc: T) {
  const { privateAccessCodeHash, _id, pub_id, ...rest } = doc;
  return serializeMediaFields({
    ...rest,
    id: pub_id,
    hasPrivateAccessCode: Boolean(privateAccessCodeHash),
  });
}

async function enrichLineup(
  lineup: { creatorId: Types.ObjectId; role?: string | null; sortOrder?: number }[] | undefined,
) {
  if (!lineup?.length) return [];
  const ids = lineup.map((l) => l.creatorId);
  const creators = await CreatorModel.find({ _id: { $in: ids } }).select("pub_id name handle").lean();
  const byId = new Map(creators.map((c) => [String(c._id), c]));
  return lineup.map((l) => {
    const creator = byId.get(String(l.creatorId));
    return {
      creatorId: creator?.pub_id ?? String(l.creatorId),
      role: l.role ?? undefined,
      sortOrder: l.sortOrder,
      name: creator?.name,
      handle: creator?.handle,
    };
  });
}

async function rsvpCountsForEvent(eventId: Types.ObjectId) {
  const rows = await EventAttendeeModel.aggregate<{ _id: string; n: number }>([
    { $match: { eventId } },
    { $group: { _id: "$response", n: { $sum: 1 } } },
  ]);
  const out = { going: 0, maybe: 0, declined: 0, total: 0 };
  for (const r of rows) {
    if (r._id === "going") out.going = r.n;
    else if (r._id === "maybe") out.maybe = r.n;
    else if (r._id === "declined") out.declined = r.n;
    out.total += r.n;
  }
  return out;
}

eventsRouter.get(
  "/public/:slug",
  validate({ params: publicSlugParams }),
  asyncHandler(async (req, res) => {
    const { slug } = req.params as z.infer<typeof publicSlugParams>;
    const code = firstQueryString(req.query.code);

    const doc = await EventModel.findOne({ slug, status: "published" }).lean();
    if (!doc) throw ApiError.notFound("Event not found");

    if (doc.visibility === "private") {
      const hash = doc.privateAccessCodeHash;
      if (hash && !verifyEventPrivateAccessCode(code ?? "", hash)) {
        throw ApiError.forbidden("Access code required");
      }
    }

    const counts = await rsvpCountsForEvent(doc._id);
    const lineup = await enrichLineup(doc.lineup as { creatorId: Types.ObjectId; role?: string | null; sortOrder?: number }[]);
    res.json({
      ...redactEventForClient(doc as EventDocLike),
      lineup,
      rsvpCounts: counts,
    });
  }),
);

eventsRouter.get(
  "/public/domain/:domain",
  validate({ params: publicDomainParams }),
  asyncHandler(async (req, res) => {
    const { domain } = req.params as z.infer<typeof publicDomainParams>;
    const code = firstQueryString(req.query.code);

    const doc = await EventModel.findOne({ customDomain: domain, status: "published" }).lean();
    if (!doc) throw ApiError.notFound("Event not found");

    if (doc.visibility === "private") {
      const hash = doc.privateAccessCodeHash;
      if (hash && !verifyEventPrivateAccessCode(code ?? "", hash)) {
        throw ApiError.forbidden("Access code required");
      }
    }

    const counts = await rsvpCountsForEvent(doc._id);
    const lineup = await enrichLineup(doc.lineup as { creatorId: Types.ObjectId; role?: string | null; sortOrder?: number }[]);
    res.json({
      ...redactEventForClient(doc as EventDocLike),
      lineup,
      rsvpCounts: counts,
    });
  }),
);

eventsRouter.post(
  "/:id/views",
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const event = await EventModel.findOne({ pub_id: id }).lean();
    if (!event) throw ApiError.notFound("Event not found");

    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
    const ipStr = Array.isArray(ip) ? ip[0] : ip;
    const ipHash = Buffer.from(ipStr).toString("base64").substring(0, 32);
    const day = new Date().toISOString().split("T")[0];

    try {
      await EventViewModel.create({
        eventId: event._id.toString(),
        ipHash,
        day,
      });
    } catch (err: any) {
      if (err.code !== 11000) {
        console.error("Failed to log event view:", err);
      }
    }
    res.status(204).send();
  })
);

const parseTagsFilter = (raw: string | string[] | undefined) => {
  if (!raw) return undefined;
  const list = (Array.isArray(raw) ? raw : raw.split(",")).map((t) => t.trim().toLowerCase()).filter(Boolean);
  return list.length ? list : undefined;
};

eventsRouter.get(
  "/browse",
  validate({ query: browseQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof browseQuery>;
    const filter: Record<string, unknown> = { status: "published", visibility: "public" };
    if (q.category) filter.category = q.category;
    if (q.city) filter.city = q.city;
    if (q.country) filter.country = q.country;
    const tagList = parseTagsFilter(q.tags);
    if (tagList?.length) filter.tags = { $in: tagList };

    const [data, total] = await Promise.all([
      EventModel.find(filter)
        .sort({ startsAt: 1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      EventModel.countDocuments(filter),
    ]);
    res.json({
      data: data.map((row) => redactEventForClient(row as EventDocLike)),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

eventsRouter.get(
  "/",
  requireAuth,
  validate({ query: organizerListQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof organizerListQuery>;
    const scope = await resolveOwnerScope(req.user!);
    const filter: Record<string, unknown> =
      scope.kind === "brand" ? { ownerBrandId: scope.brandId } : { ownerCreatorId: scope.creatorId };
    if (q.status && q.status !== "all") filter.status = q.status;
    if (q.category) filter.category = q.category;
    if (q.q?.trim()) filter.title = { $regex: q.q.trim(), $options: "i" };
    const tagList = parseTagsFilter(q.tags);
    if (tagList?.length) filter.tags = { $in: tagList };

    const [data, total] = await Promise.all([
      EventModel.find(filter)
        .sort({ startsAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      EventModel.countDocuments(filter),
    ]);
    res.json({
      data: data.map((row) => redactEventForClient(row as EventDocLike)),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

eventsRouter.post(
  "/",
  requireAuth,
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createBody>;
    const startsAt = new Date(body.startsAt);
    const endsAt = body.endsAt ? new Date(body.endsAt) : undefined;
    if (endsAt && endsAt <= startsAt) throw ApiError.badRequest("endsAt must be after startsAt");

    let baseSlug = body.slug?.trim() ? slugify(body.slug) : slugify(body.title);
    let slug = baseSlug;
    for (let i = 0; i < 12; i++) {
      const exists = await EventModel.exists({ slug });
      if (!exists) break;
      slug = `${baseSlug}-${i + 2}`;
    }

    const scope = await resolveOwnerScope(req.user!);
    const privateAccessCodeHash =
      body.visibility === "private" && body.privateAccessCode?.trim()
        ? hashEventPrivateAccessCode(body.privateAccessCode.trim())
        : undefined;

    const base = {
      slug,
      title: body.title,
      description: body.description ?? "",
      visibility: body.visibility,
      status: "draft" as const,
      startsAt,
      endsAt,
      locationLabel: body.locationLabel,
      city: body.city,
      country: body.country,
      category: body.category,
      tags: body.tags ?? [],
      bannerUrl: body.bannerUrl || undefined,
      timezone: body.timezone,
      ...(privateAccessCodeHash ? { privateAccessCodeHash } : {}),
    };
    const doc =
      scope.kind === "brand"
        ? await EventModel.create({ ...base, ownerBrandId: scope.brandId })
        : await EventModel.create({ ...base, ownerCreatorId: scope.creatorId, sponsorBrandId: body.sponsorBrandId });
    res.status(201).json(redactEventForClient(doc.toObject() as EventDocLike));
  }),
);

eventsRouter.post(
  "/:id/duplicate",
  requireAuth,
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const scope = await resolveOwnerScope(req.user!);
    const sourceEvent = await EventModel.findOne({ pub_id: id }).lean();
    if (!sourceEvent || !ownsEvent(sourceEvent, scope)) throw ApiError.notFound("Event not found");

    let baseSlug = slugify(`${sourceEvent.title}-copy`);
    let slug = baseSlug;
    for (let i = 0; i < 12; i++) {
      const exists = await EventModel.exists({ slug });
      if (!exists) break;
      slug = `${baseSlug}-${i + 2}`;
    }

    const duplicatedEvent = await EventModel.create({
      slug,
      title: `${sourceEvent.title} (Copy)`,
      description: sourceEvent.description,
      visibility: sourceEvent.visibility,
      status: "draft",
      startsAt: sourceEvent.startsAt,
      endsAt: sourceEvent.endsAt,
      locationLabel: sourceEvent.locationLabel,
      city: sourceEvent.city,
      country: sourceEvent.country,
      category: sourceEvent.category,
      tags: sourceEvent.tags,
      bannerUrl: sourceEvent.bannerUrl,
      timezone: sourceEvent.timezone,
      ownerBrandId: sourceEvent.ownerBrandId,
      ownerCreatorId: sourceEvent.ownerCreatorId,
      sponsorBrandId: sourceEvent.sponsorBrandId,
      privateAccessCodeHash: sourceEvent.privateAccessCodeHash,
      mapUrl: sourceEvent.mapUrl,
      lineup: sourceEvent.lineup,
      sessions: sourceEvent.sessions?.map(s => ({ ...s, id: newId("ess") })),
    });

    const sourceTiers = await TicketTierModel.find({ eventId: sourceEvent._id }).lean();
    for (const tier of sourceTiers) {
      await TicketTierModel.create({
        eventId: duplicatedEvent._id,
        name: tier.name,
        description: tier.description,
        priceCents: tier.priceCents,
        quantityTotal: tier.quantityTotal,
        sortOrder: tier.sortOrder,
        tierKind: tier.tierKind,
        minPerOrder: tier.minPerOrder,
        maxPerOrder: tier.maxPerOrder,
        salesStartAt: tier.salesStartAt,
        salesEndAt: tier.salesEndAt,
      });
    }

    res.status(201).json(redactEventForClient(duplicatedEvent.toObject() as EventDocLike));
  }),
);

eventsRouter.get(
  "/my-rsvps",
  requireAuth,
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number };
    const userId = req.authUserId!;
    const filter = { userId };
    const [rows, total] = await Promise.all([
      EventAttendeeModel.find(filter)
        .sort({ updatedAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      EventAttendeeModel.countDocuments(filter),
    ]);
    const eventIds = [...new Set(rows.map((r) => r.eventId))];
    const events = eventIds.length
      ? await EventModel.find({ _id: { $in: eventIds } })
        .select(
          "_id title slug startsAt endsAt status visibility locationLabel city country privateAccessCodeHash",
        )
        .lean()
      : [];
    const byId = new Map(
      events.map((e) => {
        const safe = redactEventForClient(e as EventDocLike);
        return [String(e._id), safe];
      }),
    );
    const data = rows.map((r) => ({
      rsvp: {
        _id: r._id,
        eventId: r.eventId,
        response: r.response,
        respondedAt: r.respondedAt,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      },
      event: byId.get(String(r.eventId)) ?? null,
    }));
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

eventsRouter.get(
  "/:id/attendees",
  requireAuth,
  validate({ params: idParams, query: attendeesListQuery }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const q = req.query as unknown as z.infer<typeof attendeesListQuery>;
    const scope = await resolveOwnerScope(req.user!);
    const event = await EventModel.findOne({ pub_id: id }).lean();
    if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

    const match: Record<string, unknown> = { eventId: event._id };
    if (q.response) match.response = q.response;

    const userColl = UserModel.collection.name;
    const [rows, total] = await Promise.all([
      EventAttendeeModel.aggregate<{
        _id: string;
        userId: string;
        response: string;
        respondedAt: Date;
        createdAt: Date;
        name?: string;
        avatarUrl?: string;
      }>([
        { $match: match },
        { $sort: { createdAt: 1 } },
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
            userId: 1,
            response: 1,
            respondedAt: 1,
            createdAt: 1,
            name: "$u.name",
            avatarUrl: "$u.avatarUrl",
          },
        },
      ]),
      EventAttendeeModel.countDocuments(match),
    ]);
    res.json({ data: rows, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

eventsRouter.post(
  "/:id/rsvp",
  requireAuth,
  validate({ params: idParams, body: rsvpBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const body = req.body as z.infer<typeof rsvpBody>;
    const event = await EventModel.findOne({ pub_id: id }).lean();
    if (!event) throw ApiError.notFound("Event not found");
    assertEventAcceptsRsvp(event);
    await assertNotEventBanned(event._id, req.authUserId!);

    const now = new Date();
    const set: Record<string, unknown> = { response: body.response, respondedAt: now };
    if (body.networkingOptIn !== undefined) set.networkingOptIn = body.networkingOptIn;
    const doc = await EventAttendeeModel.findOneAndUpdate(
      { eventId: event._id, userId: req.authUserId! },
      { $set: set },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    res.status(200).json(doc);
  }),
);

eventsRouter.delete(
  "/:id/rsvp",
  requireAuth,
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const event = await EventModel.findOne({ pub_id: id }).lean();
    if (!event) throw ApiError.notFound("Event not found");
    const removed = await EventAttendeeModel.findOneAndDelete({ eventId: event._id, userId: req.authUserId! });
    if (!removed) throw ApiError.notFound("No RSVP for this event");
    res.status(204).send();
  }),
);

eventsRouter.get(
  "/:id",
  requireAuth,
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const scope = await resolveOwnerScope(req.user!);
    const event = await EventModel.findOne({ pub_id: id }).lean();
    if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
    res.json(redactEventForClient(event as EventDocLike));
  }),
);

eventsRouter.patch(
  "/:id",
  requireAuth,
  validate({ params: idParams, body: patchBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const body = req.body as z.infer<typeof patchBody>;
    const scope = await resolveOwnerScope(req.user!);
    const event = await EventModel.findOne({ pub_id: id });
    if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

    if (body.title !== undefined) event.title = body.title;
    if (body.description !== undefined) event.description = body.description;
    if (body.status !== undefined) event.status = body.status;
    if (body.category !== undefined) event.category = body.category ?? undefined;
    if (body.tags !== undefined) event.tags = body.tags;
    if (body.locationLabel !== undefined) event.locationLabel = body.locationLabel ?? undefined;
    if (body.city !== undefined) event.city = body.city ?? undefined;
    if (body.country !== undefined) event.country = body.country ?? undefined;
    if (body.timezone !== undefined) event.timezone = body.timezone ?? undefined;
    if (body.bannerUrl !== undefined) {
      event.bannerUrl = body.bannerUrl === "" || body.bannerUrl === null ? undefined : body.bannerUrl;
    }
    if (body.mapUrl !== undefined) event.mapUrl = body.mapUrl === "" ? undefined : body.mapUrl ?? undefined;
    if (body.brandColor !== undefined) event.brandColor = body.brandColor;
    if (body.customDomain !== undefined) event.customDomain = body.customDomain === "" || body.customDomain === null ? undefined : body.customDomain;
    if (body.hideWatermark !== undefined) event.hideWatermark = body.hideWatermark;
    if (body.lineup !== undefined) {
      const pubIds = body.lineup.map((l) => l.creatorId);
      const creators = await CreatorModel.find({ pub_id: { $in: pubIds } }).select("_id pub_id").lean();
      const byPub = new Map(creators.map((c) => [c.pub_id, c._id]));
      event.set(
        "lineup",
        body.lineup.map((l, i) => {
          const creatorId = byPub.get(l.creatorId);
          if (!creatorId) throw ApiError.badRequest(`Creator not found: ${l.creatorId}`);
          return { creatorId, role: l.role, sortOrder: l.sortOrder ?? i };
        }),
      );
    }
    if (body.sessions !== undefined) {
      event.set(
        "sessions",
        body.sessions.map((s) => ({
          id: s.id ?? newId("ess"),
          title: s.title,
          startsAt: new Date(s.startsAt),
          endsAt: s.endsAt ? new Date(s.endsAt) : undefined,
          locationLabel: s.locationLabel,
        })),
      );
    }
    if (body.customQuestions !== undefined) {
      event.set("customQuestions", body.customQuestions);
    }

    if (body.slug !== undefined) {
      let nextSlug = slugify(body.slug);
      const excludeId = event._id;
      for (let i = 0; i < 12; i++) {
        const exists = await EventModel.findOne({ slug: nextSlug, _id: { $ne: excludeId } }).select("_id").lean();
        if (!exists) break;
        nextSlug = `${slugify(body.slug)}-${i + 2}`;
      }
      event.slug = nextSlug;
    }

    if (body.startsAt !== undefined) event.startsAt = new Date(body.startsAt);
    if (body.endsAt !== undefined) {
      event.endsAt = body.endsAt === null ? undefined : new Date(body.endsAt);
    }

    const startsAt = event.startsAt;
    const endsAt = event.endsAt;
    if (endsAt && endsAt <= startsAt) throw ApiError.badRequest("endsAt must be after startsAt");

    if (body.sponsorBrandId !== undefined) {
      if (scope.kind === "brand") {
        throw ApiError.badRequest("sponsorBrandId can only be set on creator-organized events");
      }
      event.sponsorBrandId = body.sponsorBrandId ?? undefined;
    }

    if (body.visibility !== undefined) {
      event.visibility = body.visibility;
      if (body.visibility === "public") {
        event.set("privateAccessCodeHash", undefined);
      }
    }
    if (body.privateAccessCode !== undefined) {
      if (body.privateAccessCode === "") {
        event.set("privateAccessCodeHash", undefined);
      } else {
        if (event.visibility !== "private") {
          throw ApiError.badRequest("privateAccessCode requires visibility private");
        }
        event.privateAccessCodeHash = hashEventPrivateAccessCode(body.privateAccessCode);
      }
    }

    if (event.visibility === "public") {
      event.set("privateAccessCodeHash", undefined);
    }

    if (body.facebookPixelId !== undefined) event.facebookPixelId = body.facebookPixelId;
    if (body.googleAnalyticsId !== undefined) event.googleAnalyticsId = body.googleAnalyticsId;

    const statusChangedToCancelled = event.isModified("status") && event.status === "cancelled";
    const coreDetailsChanged =
      event.status === "published" &&
      !statusChangedToCancelled &&
      (event.isModified("startsAt") ||
        event.isModified("locationLabel") ||
        event.isModified("city") ||
        event.isModified("country"));

    await event.save();

    if (statusChangedToCancelled || coreDetailsChanged) {
      const userIds = await TicketModel.distinct("userId", { eventId: event._id, status: "confirmed" });
      const type = statusChangedToCancelled ? "event_cancelled" : "event_updated";
      const title = statusChangedToCancelled ? `${event.title} has been cancelled` : `${event.title} has been updated`;
      const plainBody = statusChangedToCancelled
        ? `We regret to inform you that ${event.title} has been cancelled.`
        : `Important details for ${event.title} have changed. Please check the event page for the latest updates.`;

      for (const userId of userIds) {
        await notifyUser({
          userId,
          type,
          title,
          body: plainBody,
          link: `/events/${event.slug || event.pub_id}`,
        }).catch((err) => logger.error("Failed to queue event update notification", { userId, error: err.message }));
      }
    }
    res.json(redactEventForClient(event.toObject() as EventDocLike));
  }),
);

eventsRouter.delete(
  "/:id",
  requireAuth,
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const scope = await resolveOwnerScope(req.user!);
    const event = await EventModel.findOne({ pub_id: id });
    if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
    if (event.status !== "draft") {
      throw ApiError.businessRule("Only draft events can be deleted. Cancel via PATCH (status) instead.");
    }
    const eventOid = event._id;
    await EventAttendeeModel.deleteMany({ eventId: eventOid });
    await TicketModel.deleteMany({ eventId: eventOid });
    await TicketTierModel.deleteMany({ eventId: eventOid });
    await EventScannerTokenModel.deleteMany({ eventId: eventOid });
    await EventLiveUpdateModel.deleteMany({ eventId: eventOid });
    await EventMediaModel.deleteMany({ eventId: eventOid });
    await EventReportModel.deleteMany({ eventId: eventOid });
    await EventBanModel.deleteMany({ eventId: eventOid });
    await ThreadModel.deleteMany({ kind: "event", eventId: eventOid });
    await event.deleteOne();
    res.status(204).send();
  }),
);

eventsRouter.get(
  "/:id/chat",
  requireAuth,
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const event = await EventModel.findOne({ pub_id: id }).lean();
    if (!event) throw ApiError.notFound("Event not found");
    if (!(await userCanAccessEventChat(event._id, req.user!))) {
      throw ApiError.forbidden("You need a ticket or RSVP to access this event chat");
    }
    const thread = await ThreadModel.findOne({ kind: "event", eventId: event._id }).lean();
    if (!thread) {
      res.json({ threadId: null, joined: false, canJoin: true });
      return;
    }
    const joined = thread.participantUserIds.some((pid) => pid.equals(req.authUserId!));
    res.json({
      threadId: thread._id,
      joined,
      canJoin: true,
      preview: thread.preview,
      lastMessageAt: thread.lastMessageAt,
    });
  }),
);

eventsRouter.post(
  "/:id/chat/join",
  requireAuth,
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof idParams>;
    const event = await EventModel.findOne({ pub_id: id }).lean();
    if (!event) throw ApiError.notFound("Event not found");
    const thread = await joinEventChat(event._id, req.user!);
    res.json({ threadId: thread._id, joined: true });
  }),
);

mountEventScanner(eventsRouter);
mountEventTicketing(eventsRouter);
mountEventAnnouncements(eventsRouter);
mountEventOperations(eventsRouter);
mountEventAnalytics(eventsRouter);
mountPromoCodes(eventsRouter);
mountEventTeam(eventsRouter);
mountEventCrm(eventsRouter);
