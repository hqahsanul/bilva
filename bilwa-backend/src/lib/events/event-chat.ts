import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { resolveAuthUserId } from "../db/lookup.js";
import { BrandModel } from "../models/brand.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { EventAttendeeModel } from "../models/event-attendee.model.js";
import { EventModel } from "../models/event.model.js";
import { TicketModel } from "../models/ticket.model.js";
import { ThreadModel } from "../models/thread.model.js";
import { UserModel } from "../models/user.model.js";
import { ownsEvent, resolveOwnerScope } from "./event-organizer.js";
import type { AccessTokenPayload } from "../auth/jwt.js";

export async function userCanAccessEventChat(
  eventId: Types.ObjectId,
  user: AccessTokenPayload,
): Promise<boolean> {
  const event = await EventModel.findById(eventId).lean();
  if (!event || event.status !== "published") return false;
  try {
    const scope = await resolveOwnerScope(user);
    if (ownsEvent(event, scope)) return true;
  } catch {
    /* not organizer */
  }
  const authUserId = await resolveAuthUserId(user.sub);
  const [ticket, rsvp] = await Promise.all([
    TicketModel.exists({ eventId, userId: authUserId, status: "confirmed" }),
    EventAttendeeModel.exists({ eventId, userId: authUserId, response: { $in: ["going", "maybe"] } }),
  ]);
  return Boolean(ticket || rsvp);
}

async function participantFromUser(authUserId: Types.ObjectId) {
  const user = await UserModel.findById(authUserId).lean();
  if (!user) return null;
  if (user.role === "brand") {
    const brand = await BrandModel.findOne({ userId: authUserId }).lean();
    if (!brand) return null;
    return {
      userId: authUserId,
      role: "brand" as const,
      name: brand.name,
      img: brand.logoUrl ?? "",
    };
  }
  const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
  if (!creator) return null;
  return {
    userId: authUserId,
    role: "creator" as const,
    name: creator.name,
    handle: creator.handle,
    img: creator.img ?? "",
  };
}

export async function ensureEventThread(eventId: Types.ObjectId) {
  const existing = await ThreadModel.findOne({ kind: "event", eventId });
  if (existing) return existing;

  const event = await EventModel.findById(eventId).lean();
  if (!event) throw ApiError.notFound("Event not found");

  const participants: Array<{
    userId: Types.ObjectId;
    role: "brand" | "creator";
    name?: string;
    handle?: string;
    img?: string;
  }> = [];
  const userIds: Types.ObjectId[] = [];

  if (event.ownerBrandId) {
    const brand = await BrandModel.findOne({ pub_id: event.ownerBrandId }).lean();
    if (brand && !userIds.some((id) => id.equals(brand.userId))) {
      userIds.push(brand.userId);
      participants.push({
        userId: brand.userId,
        role: "brand",
        name: brand.name,
        img: brand.logoUrl ?? "",
      });
    }
  }
  if (event.ownerCreatorId) {
    const creator = await CreatorModel.findOne({ pub_id: event.ownerCreatorId }).lean();
    if (creator && !userIds.some((id) => id.equals(creator.userId))) {
      userIds.push(creator.userId);
      participants.push({
        userId: creator.userId,
        role: "creator",
        name: creator.name,
        handle: creator.handle,
        img: creator.img ?? "",
      });
    }
  }

  return ThreadModel.create({
    kind: "event",
    eventId,
    participants,
    participantUserIds: userIds,
    preview: `Event chat · ${event.title}`,
    lastMessageAt: new Date(),
  });
}

export async function joinEventChat(eventId: Types.ObjectId, user: AccessTokenPayload) {
  if (!(await userCanAccessEventChat(eventId, user))) {
    throw ApiError.forbidden("You need a ticket or RSVP to join this event chat");
  }
  const authUserId = await resolveAuthUserId(user.sub);
  const thread = await ensureEventThread(eventId);
  if (thread.participantUserIds.some((id) => id.equals(authUserId))) {
    return thread;
  }
  const p = await participantFromUser(authUserId);
  if (!p) throw ApiError.notFound("Profile not found");
  thread.participants.push(p);
  thread.participantUserIds.push(authUserId);
  thread.unreadByUser.set(String(authUserId), 0);
  await thread.save();
  return thread;
}
