import { ApiError } from "../errors/index.js";
import type { AccessTokenPayload } from "../auth/jwt.js";
import { BrandModel } from "../models/brand.model.js";
import { CampaignModel } from "../models/campaign.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { EventAttendeeModel } from "../models/event-attendee.model.js";
import { EventModel } from "../models/event.model.js";
import { HireModel } from "../models/hire.model.js";
import { TicketModel } from "../models/ticket.model.js";
import { ownsEvent, resolveOwnerScope } from "../events/event-organizer.js";

export async function assertCanOpenDispute(
  subjectType: "campaign" | "event",
  subjectId: string,
  user: AccessTokenPayload,
) {
  if (subjectType === "campaign") {
    const campaign = await CampaignModel.findById(subjectId).lean();
    if (!campaign) throw ApiError.notFound("Campaign not found");
    if (user.role === "brand") {
      const brand = await BrandModel.findOne({ userId: user.sub }).lean();
      if (brand && String(brand._id) === String(campaign.brandId)) return;
    }
    if (user.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: user.sub }).lean();
      if (creator) {
        const hired = await HireModel.exists({ campaignId: subjectId, creatorId: creator._id });
        if (hired) return;
      }
    }
    throw ApiError.forbidden("You must be the campaign brand or a hired creator to open a dispute");
  }

  const event = await EventModel.findById(subjectId).lean();
  if (!event) throw ApiError.notFound("Event not found");
  try {
    const scope = await resolveOwnerScope(user);
    if (ownsEvent(event, scope)) return;
  } catch {
    /* not organizer */
  }
  const [ticket, rsvp] = await Promise.all([
    TicketModel.exists({ eventId: subjectId, userId: user.sub, status: "confirmed" }),
    EventAttendeeModel.exists({
      eventId: subjectId,
      userId: user.sub,
      response: { $in: ["going", "maybe"] },
    }),
  ]);
  if (ticket || rsvp) return;
  throw ApiError.forbidden("You need a ticket or RSVP to open an event dispute");
}
