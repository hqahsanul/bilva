import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { EventAttendeeModel } from "../models/event-attendee.model.js";
import { EventBanModel } from "../models/event-ban.model.js";
import { TicketModel } from "../models/ticket.model.js";

export function eventHasEnded(event: { startsAt: Date; endsAt?: Date | null }): boolean {
  const now = Date.now();
  if (event.endsAt) return event.endsAt.getTime() <= now;
  return event.startsAt.getTime() <= now;
}

export async function assertNotEventBanned(eventId: Types.ObjectId, userId: Types.ObjectId): Promise<void> {
  const ban = await EventBanModel.exists({ eventId, userId });
  if (ban) throw ApiError.forbidden("You are restricted from this event");
}

export async function userCanContributeEventMedia(
  eventId: Types.ObjectId,
  userId: Types.ObjectId,
  event: { startsAt: Date; endsAt?: Date | null },
): Promise<boolean> {
  if (!eventHasEnded(event)) return false;
  const [rsvp, ticket] = await Promise.all([
    EventAttendeeModel.exists({ eventId, userId, response: { $in: ["going", "maybe"] } }),
    TicketModel.exists({ eventId, userId, status: "confirmed" }),
  ]);
  return Boolean(rsvp || ticket);
}
