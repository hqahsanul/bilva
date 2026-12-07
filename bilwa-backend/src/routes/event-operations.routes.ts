import type { Router } from "express";
import type { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  CreatorModel,
  EventAttendeeModel,
  EventBanModel,
  EventMediaModel,
  EventModel,
  EventReportModel,
  FileModel,
  optionalAuth,
  resolvePublicUrl,
  paginationQuerySchema,
  requireAuth,
  TicketModel,
  TicketTierModel,
  UserModel,
  validate,
} from "../lib/index.js";
import { rowsToCsv } from "../lib/events/event-export.js";
import {
  assertNotEventBanned,
  eventHasEnded,
  userCanContributeEventMedia,
} from "../lib/events/event-moderation.js";
import { ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";

const idParamsEvent = z.object({
  id: z
    .string()
    .regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id")
    .max(64),
});

const mediaIdParams = idParamsEvent.extend({
  mediaId: z.string().regex(/^emd_[A-Za-z0-9]+$/).max(64),
});

const reportIdParams = idParamsEvent.extend({
  reportId: z.string().regex(/^erp_[A-Za-z0-9]+$/).max(64),
});

const addMediaBody = z.object({
  fileId: z.string().regex(/^fil_[A-Za-z0-9]+$/).max(64),
  caption: z.string().max(2000).optional(),
  kind: z.enum(["photo", "video"]).default("photo"),
});

const createReportBody = z.object({
  reason: z.string().min(1).max(500),
  details: z.string().max(5000).optional(),
  targetUserId: z.string().optional(),
});

const patchReportBody = z.object({
  status: z.enum(["resolved", "dismissed"]),
});

const createBanBody = z.object({
  userId: z.string().min(4).max(64),
  reason: z.string().max(2000).optional(),
});

export function mountEventOperations(router: Router) {
  router.get(
    "/:id/networking-attendees",
    requireAuth,
    validate({ params: idParamsEvent, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as { page: number; pageSize: number };
      const userId = req.authUserId!;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || event.status !== "published") throw ApiError.notFound("Event not found");

      const [rsvpOk, ticketOk] = await Promise.all([
        EventAttendeeModel.exists({
          eventId: event._id,
          userId,
          response: { $in: ["going", "maybe"] },
        }),
        TicketModel.exists({ eventId: event._id, userId, status: "confirmed" }),
      ]);
      const scope = await resolveOwnerScope(req.user!).catch(() => null);
      const isOrganizer = scope && ownsEvent(event, scope);
      if (!isOrganizer && !rsvpOk && !ticketOk) {
        throw ApiError.forbidden("RSVP or ticket required to view networking attendees");
      }

      const match = {
        eventId: event._id,
        networkingOptIn: true,
        response: { $in: ["going", "maybe"] as const },
      };
      const userColl = UserModel.collection.name;
      const [rows, total] = await Promise.all([
        EventAttendeeModel.aggregate<{
          userId: string;
          response: string;
          name?: string;
          handle?: string;
          avatarUrl?: string;
        }>([
          { $match: match },
          { $sort: { createdAt: 1 } },
          { $skip: (q.page - 1) * q.pageSize },
          { $limit: q.pageSize },
          { $lookup: { from: userColl, localField: "userId", foreignField: "_id", as: "u" } },
          { $unwind: { path: "$u", preserveNullAndEmptyArrays: true } },
          {
            $lookup: {
              from: CreatorModel.collection.name,
              localField: "userId",
              foreignField: "userId",
              as: "c",
            },
          },
          { $unwind: { path: "$c", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              userId: 1,
              response: 1,
              name: { $ifNull: ["$c.name", "$u.name"] },
              handle: "$c.handle",
              avatarUrl: { $ifNull: ["$c.img", "$u.avatarUrl"] },
            },
          },
        ]),
        EventAttendeeModel.countDocuments(match),
      ]);
      res.json({ data: rows, meta: buildPaginationMeta(q.page, q.pageSize, total) });
    }),
  );

  router.get(
    "/:id/media",
    optionalAuth,
    validate({ params: idParamsEvent, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as { page: number; pageSize: number };
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");
      if (event.status !== "published") {
        if (!req.user) throw ApiError.notFound("Event not found");
        const scope = await resolveOwnerScope(req.user);
        if (!ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
      }

      const filter = { eventId: event._id };
      const [rows, total] = await Promise.all([
        EventMediaModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((q.page - 1) * q.pageSize)
          .limit(q.pageSize)
          .lean(),
        EventMediaModel.countDocuments(filter),
      ]);
      const fileIds = rows.map((r) => r.fileId);
      const files = fileIds.length
        ? await FileModel.find({ _id: { $in: fileIds }, status: "uploaded" }).lean()
        : [];
      const fileMap = new Map(files.map((f) => [String(f._id), f]));
      const data = rows
        .map((m) => {
          const file = fileMap.get(String(m.fileId));
          if (!file) return null;
          return {
            ...m,
            file: { id: file.pub_id, url: resolvePublicUrl(file), name: file.name, mimeType: file.mimeType },
          };
        })
        .filter(Boolean);
      res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
    }),
  );

  router.post(
    "/:id/media",
    requireAuth,
    validate({ params: idParamsEvent, body: addMediaBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof addMediaBody>;
      const userId = req.authUserId!;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || event.status === "cancelled") throw ApiError.notFound("Event not found");

      let isOrganizer = false;
      try {
        const scope = await resolveOwnerScope(req.user!);
        isOrganizer = ownsEvent(event, scope);
      } catch {
        isOrganizer = false;
      }
      if (!isOrganizer) {
        if (!eventHasEnded(event)) {
          throw ApiError.businessRule("Post-event media can be added after the event has ended");
        }
        const can = await userCanContributeEventMedia(event._id, userId, event);
        if (!can) throw ApiError.forbidden("Only attendees can add post-event media");
      }

      await assertNotEventBanned(event._id, userId);
      const file = await FileModel.findOne({ pub_id: body.fileId, ownerUserId: userId, status: "uploaded" }).lean();
      if (!file) throw ApiError.badRequest("File not found or upload not completed");

      const doc = await EventMediaModel.create({
        eventId: event._id,
        fileId: file._id,
        uploadedByUserId: userId,
        caption: body.caption,
        kind: body.kind,
      });
      res.status(201).json({
        ...doc.toObject(),
        file: { id: file.pub_id, url: resolvePublicUrl(file), name: file.name },
      });
    }),
  );

  router.delete(
    "/:id/media/:mediaId",
    requireAuth,
    validate({ params: mediaIdParams }),
    asyncHandler(async (req, res) => {
      const { id: eventId, mediaId } = req.params as z.infer<typeof mediaIdParams>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");
      const media = await EventMediaModel.findOne({ _id: mediaId, eventId: event._id });
      if (!media) throw ApiError.notFound("Media not found");
      const scope = await resolveOwnerScope(req.user!);
      const isOrganizer = ownsEvent(event, scope);
      if (!isOrganizer && !media.uploadedByUserId?.equals(req.authUserId!)) throw ApiError.forbidden();
      await media.deleteOne();
      res.status(204).send();
    }),
  );

  router.post(
    "/:id/reports",
    requireAuth,
    validate({ params: idParamsEvent, body: createReportBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof createReportBody>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || event.status === "cancelled") throw ApiError.notFound("Event not found");

      const doc = await EventReportModel.create({
        eventId: event._id,
        reporterUserId: req.authUserId!,
        targetUserId: body.targetUserId,
        reason: body.reason,
        details: body.details,
        status: "open",
      });
      res.status(201).json(doc);
    }),
  );

  router.get(
    "/:id/reports",
    requireAuth,
    validate({ params: idParamsEvent, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as { page: number; pageSize: number };
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const filter = { eventId: event._id };
      const [data, total] = await Promise.all([
        EventReportModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((q.page - 1) * q.pageSize)
          .limit(q.pageSize)
          .lean(),
        EventReportModel.countDocuments(filter),
      ]);
      res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
    }),
  );

  router.patch(
    "/:id/reports/:reportId",
    requireAuth,
    validate({ params: reportIdParams, body: patchReportBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId, reportId } = req.params as z.infer<typeof reportIdParams>;
      const body = req.body as z.infer<typeof patchReportBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const report = await EventReportModel.findOne({ _id: reportId, eventId: event._id });
      if (!report) throw ApiError.notFound("Report not found");
      report.status = body.status;
      report.resolvedAt = new Date();
      report.resolvedByUserId = req.authUserId!;
      await report.save();
      res.json(report);
    }),
  );

  router.post(
    "/:id/bans",
    requireAuth,
    validate({ params: idParamsEvent, body: createBanBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof createBanBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      try {
        const doc = await EventBanModel.create({
          eventId: event._id,
          userId: body.userId,
          reason: body.reason,
          bannedByUserId: req.authUserId!,
        });
        res.status(201).json(doc);
      } catch (e: unknown) {
        const code = (e as { code?: number }).code;
        if (code === 11_000 || code === 11000) throw ApiError.conflict("User is already banned from this event");
        throw e;
      }
    }),
  );

  router.get(
    "/:id/bans",
    requireAuth,
    validate({ params: idParamsEvent, query: paginationQuerySchema }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const q = req.query as unknown as { page: number; pageSize: number };
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const [data, total] = await Promise.all([
        EventBanModel.find({ eventId: event._id })
          .sort({ createdAt: -1 })
          .skip((q.page - 1) * q.pageSize)
          .limit(q.pageSize)
          .lean(),
        EventBanModel.countDocuments({ eventId: event._id }),
      ]);
      res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
    }),
  );

  router.delete(
    "/:id/bans/:userId",
    requireAuth,
    validate({
      params: idParamsEvent.extend({ userId: z.string().min(4).max(64) }),
    }),
    asyncHandler(async (req, res) => {
      const { id: eventId, userId } = req.params as { id: string; userId: string };
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
      const removed = await EventBanModel.findOneAndDelete({ eventId: event._id, userId });
      if (!removed) throw ApiError.notFound("Ban not found");
      res.status(204).send();
    }),
  );

  router.get(
    "/:id/attendees/export",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const userColl = UserModel.collection.name;
      const rows = await EventAttendeeModel.aggregate<{
        userId: string;
        response: string;
        respondedAt?: Date;
        name?: string;
      }>([
        { $match: { eventId: event._id } },
        { $sort: { createdAt: 1 } },
        {
          $lookup: { from: userColl, localField: "userId", foreignField: "_id", as: "u" },
        },
        { $unwind: { path: "$u", preserveNullAndEmptyArrays: true } },
        { $project: { userId: 1, response: 1, respondedAt: 1, name: "$u.name" } },
      ]);

      const csv = rowsToCsv(
        ["userId", "name", "response", "respondedAt"],
        rows.map((r) => [
          r.userId,
          r.name ?? "",
          r.response,
          r.respondedAt ? new Date(r.respondedAt).toISOString() : "",
        ]),
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="event-${eventId}-guest-list.csv"`);
      res.send(csv);
    }),
  );

  router.get(
    "/:id/report/export",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const userColl = UserModel.collection.name;
      const tierMap = new Map(
        (await TicketTierModel.find({ eventId: event._id }).lean()).map((t) => [String(t._id), t.name]),
      );

      const [rsvpRows, ticketRows, tiers] = await Promise.all([
        EventAttendeeModel.aggregate<{ userId: string; response: string; name?: string }>([
          { $match: { eventId: event._id } },
          { $lookup: { from: userColl, localField: "userId", foreignField: "_id", as: "u" } },
          { $unwind: { path: "$u", preserveNullAndEmptyArrays: true } },
          { $project: { userId: 1, response: 1, name: "$u.name" } },
        ]),
        TicketModel.aggregate<{
          userId: string;
          tierId: string;
          status: string;
          checkedInAt?: Date;
          pricePaidCents?: number;
          name?: string;
        }>([
          { $match: { eventId: event._id } },
          { $lookup: { from: userColl, localField: "userId", foreignField: "_id", as: "u" } },
          { $unwind: { path: "$u", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              userId: 1,
              tierId: 1,
              status: 1,
              checkedInAt: 1,
              pricePaidCents: 1,
              name: "$u.name",
            },
          },
        ]),
        TicketTierModel.find({ eventId: event._id }).lean(),
      ]);

      const tierSales = tiers.map((t) => {
        const sold = ticketRows.filter((x) => String(x.tierId) === String(t._id) && x.status === "confirmed").length;
        return [t.name, String(t.priceCents), String(t.quantityTotal), String(sold)];
      });

      const ticketCsv = rowsToCsv(
        ["userId", "name", "tier", "status", "checkedInAt", "pricePaidCents"],
        ticketRows.map((r) => [
          r.userId,
          r.name ?? "",
          tierMap.get(String(r.tierId)) ?? String(r.tierId),
          r.status,
          r.checkedInAt ? new Date(r.checkedInAt).toISOString() : "",
          r.pricePaidCents != null ? String(r.pricePaidCents) : "",
        ]),
      );

      const rsvpCsv = rowsToCsv(
        ["userId", "name", "response"],
        rsvpRows.map((r) => [r.userId, r.name ?? "", r.response]),
      );

      const summaryCsv = rowsToCsv(
        ["tierName", "priceCents", "quantityTotal", "soldConfirmed"],
        tierSales,
      );

      const combined = [
        `# Event: ${event.title}`,
        `# Event ID: ${eventId}`,
        `# Exported: ${new Date().toISOString()}`,
        "",
        "## Ticket tiers",
        summaryCsv,
        "",
        "## Tickets",
        ticketCsv,
        "",
        "## RSVPs",
        rsvpCsv,
      ].join("\r\n");

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="event-${eventId}-report.csv"`);
      res.send(combined);
    }),
  );
}
