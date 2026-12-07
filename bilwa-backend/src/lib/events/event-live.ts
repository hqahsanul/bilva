import type { Types } from "mongoose";
import { EventLiveUpdateModel } from "../models/event-live-update.model.js";
import { publish } from "../queue/rabbitmq.js";
import { Topics } from "../queue/topics.js";

export type EventLiveUpdateType = "announcement" | "check_in" | "ticket_booked";

export async function publishEventLiveUpdate(
  eventId: Types.ObjectId,
  type: EventLiveUpdateType,
  payload: Record<string, unknown>,
): Promise<void> {
  const doc = await EventLiveUpdateModel.create({ eventId, type, payload });
  const occurredAt = doc.createdAt?.toISOString() ?? new Date().toISOString();
  await publish(Topics.EventLiveUpdate, {
    eventId,
    updateId: doc._id,
    type,
    payload,
    occurredAt,
  });
}
