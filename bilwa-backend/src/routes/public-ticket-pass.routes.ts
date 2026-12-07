import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  EventModel,
  TicketModel,
  TicketTierModel,
  validate,
  verifyCheckedInPassViewToken,
} from "../lib/index.js";

export const publicTicketPassRouter = Router();

const passParams = z.object({
  ticketId: z.string().regex(/^tix_[A-Za-z0-9]+$/).max(64),
});

publicTicketPassRouter.get(
  "/:ticketId/pass",
  validate({
    params: passParams,
    query: z.object({ v: z.string().min(8).max(64) }),
  }),
  asyncHandler(async (req, res) => {
    const { ticketId } = req.params as z.infer<typeof passParams>;
    const { v } = req.query as { v: string };
    if (!verifyCheckedInPassViewToken(ticketId, v)) throw ApiError.notFound("Pass not found");

    const ticket = await TicketModel.findOne({ pub_id: ticketId, status: "confirmed" }).lean();
    if (!ticket?.checkedInAt) throw ApiError.notFound("Pass not found");

    const [event, tier] = await Promise.all([
      EventModel.findById(ticket.eventId).select("pub_id title slug startsAt customQuestions").lean(),
      TicketTierModel.findById(ticket.tierId).select("pub_id name").lean(),
    ]);
    if (!event) throw ApiError.notFound("Pass not found");

    res.json({
      ticket: {
        id: ticket.pub_id,
        checkedInAt: ticket.checkedInAt,
        holderFullName: ticket.holderFullName,
        holderAge: ticket.holderAge,
        customAnswers: ticket.customAnswers,
      },
      event: {
        id: event.pub_id,
        title: event.title,
        slug: event.slug,
        startsAt: event.startsAt,
        customQuestions: event.customQuestions,
      },
      tier: { id: tier?.pub_id, name: tier?.name ?? "Admission" },
    });
  }),
);
