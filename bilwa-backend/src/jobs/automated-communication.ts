import cron from "node-cron";
import { EventModel } from "../lib/models/event.model.js";
import { TicketModel } from "../lib/models/ticket.model.js";
import { notifyUser } from "../lib/email/notifyUser.js";
import { logger } from "../lib/logger/index.js";

export function startAutomatedCommunicationJobs() {
  // Run every 15 minutes
  cron.schedule("*/15 * * * *", async () => {
    try {
      await processEventReminders();
      await processThankYous();
    } catch (err: any) {
      logger.error("Automated communication cron failed", { error: err.message });
    }
  });
}

async function processEventReminders() {
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  // Find published events starting in the next 24 hours that haven't sent reminders yet
  const events = await EventModel.find({
    status: "published",
    startsAt: { $lte: in24Hours, $gte: now },
    remindersSentAt: { $exists: false },
  }).lean();

  for (const event of events) {
    const userIds = await TicketModel.distinct("userId", { eventId: event._id, status: "confirmed" });

    for (const userId of userIds) {
      await notifyUser({
        userId,
        type: "event_reminder",
        title: `Reminder: ${event.title} is coming up!`,
        body: `Your event ${event.title} is starting soon at ${event.locationLabel || "its scheduled location"}.`,
        link: `/events/${event.slug || event.pub_id}`,
      });
    }

    await EventModel.updateOne({ _id: event._id }, { $set: { remindersSentAt: new Date() } });
    logger.info("Sent event reminders", { eventId: event._id, count: userIds.length });
  }
}

async function processThankYous() {
  const now = new Date();
  const ago24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // Find published events that ended at least 24 hours ago
  // If endsAt is null, fallback to startsAt + 4 hours
  const eventsWithEndsAt = await EventModel.find({
    status: "published",
    endsAt: { $lte: ago24Hours },
    thankYousSentAt: { $exists: false },
  }).lean();

  const eventsWithoutEndsAt = await EventModel.find({
    status: "published",
    endsAt: { $exists: false },
    startsAt: { $lte: new Date(ago24Hours.getTime() - 4 * 60 * 60 * 1000) }, // started 28 hours ago
    thankYousSentAt: { $exists: false },
  }).lean();

  const events = [...eventsWithEndsAt, ...eventsWithoutEndsAt];

  for (const event of events) {
    const userIds = await TicketModel.distinct("userId", { eventId: event._id, status: "confirmed" });

    for (const userId of userIds) {
      await notifyUser({
        userId,
        type: "event_thank_you",
        title: `Thank you for attending ${event.title}!`,
        body: `We hope you enjoyed ${event.title}. We would love to hear your feedback!`,
        link: `/events/${event.slug || event.pub_id}`,
      });
    }

    await EventModel.updateOne({ _id: event._id }, { $set: { thankYousSentAt: new Date() } });
    logger.info("Sent event thank yous", { eventId: event._id, count: userIds.length });
  }
}
