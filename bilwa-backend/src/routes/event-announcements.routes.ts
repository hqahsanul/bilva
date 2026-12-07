import type { Router } from "express";
import type { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  EventAnnouncementModel,
  EventAttendeeModel,
  EventModel,
  paginationQuerySchema,
  publish,
  requireAuth,
  TicketModel,
  Topics,
  validate,
} from "../lib/index.js";
import { publishEventLiveUpdate } from "../lib/events/event-live.js";
import { ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";

const MAX_ANNOUNCEMENT_RECIPIENTS = 5_000;

const idParamsEvent = z.object({
  id: z
    .string()
    .regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id")
    .max(64),
});

const createAnnouncementBody = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(10_000),
});

export function mountEventAnnouncements(router: Router) {
  router.post(
    "/:id/announcements",
    requireAuth,
    validate({ params: idParamsEvent, body: createAnnouncementBody }),
    asyncHandler(async (req, res) => {
      const { id: eventPubId } = req.params as z.infer<typeof idParamsEvent>;
      const body = req.body as z.infer<typeof createAnnouncementBody>;
      const scope = await resolveOwnerScope(req.user!);
      const event = await EventModel.findOne({ pub_id: eventPubId });
      if (!event || !ownsEvent(event, scope)) throw ApiError.notFound("Event not found");

      const authorId = req.authUserId!;
      const doc = await EventAnnouncementModel.create({
        eventId: event._id,
        title: body.title,
        body: body.body,
        createdByUserId: authorId,
        recipientCount: 0,
      });

      let recipientCount = 0;
      if (event.status === "published") {
        const [rsvpIds, ticketIds] = await Promise.all([
          EventAttendeeModel.distinct("userId", {
            eventId: event._id,
            response: { $in: ["going", "maybe"] },
          }),
          TicketModel.distinct("userId", { eventId: event._id, status: "confirmed" }),
        ]);
        const recipients = new Set<Types.ObjectId>([...rsvpIds, ...ticketIds]);
        recipients.forEach((uid) => {
          if (uid.equals(authorId)) recipients.delete(uid);
        });

        if (recipients.size > MAX_ANNOUNCEMENT_RECIPIENTS) {
          await EventAnnouncementModel.deleteOne({ _id: doc._id });
          throw ApiError.businessRule(
            `Too many recipients (${recipients.size}). Contact support to send large blasts.`,
          );
        }

        const linkPath = event.slug ? `/events/${event.slug}` : `/events/${eventPubId}`;
        const recipientList = [...recipients];
        const chunkSize = 200;
        for (let i = 0; i < recipientList.length; i += chunkSize) {
          const part = recipientList.slice(i, i + chunkSize);
          await Promise.all(
            part.map((userId) =>
              publish(Topics.NotificationCreate, {
                userId,
                type: "event_announcement",
                title: body.title,
                body: body.body,
                link: linkPath,
                meta: { eventId: eventPubId, announcementId: doc._id },
              }),
            ),
          );
        }
        recipientCount = recipients.size;
        doc.recipientCount = recipientCount;
        await doc.save();
      }

      await publishEventLiveUpdate(event._id, "announcement", {
        announcementId: doc._id,
        title: body.title,
        recipientCount,
      });

      res.status(201).json({ ...doc.toObject(), recipientCount });
    }),
  );

  router.get(
    "/:id/announcements",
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
        EventAnnouncementModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((q.page - 1) * q.pageSize)
          .limit(q.pageSize)
          .lean(),
        EventAnnouncementModel.countDocuments(filter),
      ]);
      res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
    }),
  );
}
