import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  env,
  logger,
  PaymentCheckoutModel,
  requireAuth,
  UserModel,
  validate,
} from "../lib/index.js";
import { createStripeCheckoutSession, isStripeLive, stripePublishableKey } from "../lib/psp/stripe.js";
import { completePaymentCheckout } from "../lib/psp/complete-checkout.js";
import { EventModel } from "../lib/models/event.model.js";
import { TicketTierModel } from "../lib/models/ticket-tier.model.js";
import { assertNotBlocklisted } from "../lib/trust/blocklist.js";

export const paymentsRouter = Router();

const ticketAttendeeSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  age: z.number().int().min(0).max(120),
});

const ticketCheckoutBody = z.object({
  eventId: z.string().regex(/^evt_[A-Za-z0-9]+$/),
  tierId: z.string().regex(/^ttr_[A-Za-z0-9]+$/),
  attendees: z.array(ticketAttendeeSchema).min(1).max(10),
});

paymentsRouter.get(
  "/config",
  asyncHandler(async (_req, res) => {
    const stripe = isStripeLive();
    res.json({
      ticketCheckout: env.PSP_ENABLED ? (stripe ? "stripe" : "demo") : "wallet",
      pspEnabled: env.PSP_ENABLED,
      stripePublishableKey: stripe ? stripePublishableKey() : null,
      demoMode: env.PSP_ENABLED && !stripe,
      message: !env.PSP_ENABLED
        ? "Tickets are purchased via wallet balance."
        : stripe
          ? "Pay with card via Stripe Checkout."
          : "PSP enabled in demo mode — use Confirm payment (no real charge).",
    });
  }),
);

paymentsRouter.post(
  "/ticket-checkout",
  requireAuth,
  validate({ body: ticketCheckoutBody }),
  asyncHandler(async (req, res) => {
    if (!env.PSP_ENABLED) {
      throw ApiError.businessRule("Card checkout is disabled. Use wallet booking.");
    }

    const { eventId: eventPubId, tierId: tierPubId, attendees } = req.body as z.infer<typeof ticketCheckoutBody>;
    const userId = req.authUserId!;
    await assertNotBlocklisted(userId);

    const event = await EventModel.findOne({ pub_id: eventPubId }).lean();
    if (!event || event.status !== "published") throw ApiError.notFound("Event not found");

    const tier = await TicketTierModel.findOne({ pub_id: tierPubId, eventId: event._id, isActive: true }).lean();
    if (!tier) throw ApiError.notFound("Ticket tier not found");
    if (tier.priceCents <= 0) throw ApiError.businessRule("This tier is free — book without checkout");

    const qty = attendees.length;
    const lineTotalCents = tier.priceCents * qty;

    const checkout = await PaymentCheckoutModel.create({
      userId,
      kind: "event_ticket",
      status: "pending",
      amountCents: lineTotalCents,
      metadata: {
        eventId: event.pub_id,
        tierId: tier.pub_id,
        eventTitle: event.title,
        tierName: tier.name,
        quantity: qty,
        attendeesJson: JSON.stringify(attendees),
      },
    });

    const base = env.APP_PUBLIC_URL.replace(/\/$/, "");
    const successUrl = `${base}/me/tickets?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${base}/e/${event.slug}?checkout=cancelled`;

    if (isStripeLive()) {
      const user = await UserModel.findById(userId).select("email").lean();
      const session = await createStripeCheckoutSession({
        amountCents: lineTotalCents,
        successUrl,
        cancelUrl,
        customerEmail: user?.email,
        description: `${event.title} — ${tier.name} ×${qty}`,
        metadata: { checkoutId: checkout.pub_id, eventId: eventPubId, tierId: tierPubId, userId: req.user!.sub },
      });
      checkout.stripeSessionId = session.sessionId;
      await checkout.save();
      res.status(201).json({
        checkoutId: checkout.pub_id,
        mode: "stripe",
        url: session.url,
      });
      return;
    }

    res.status(201).json({
      checkoutId: checkout.pub_id,
      mode: "demo",
      demoConfirm: true,
      message: "Demo PSP: call POST /v1/payments/checkout/:id/confirm to complete.",
    });
  }),
);

paymentsRouter.post(
  "/checkout/:checkoutId/confirm",
  requireAuth,
  validate({
    params: z.object({ checkoutId: z.string().regex(/^chk_[A-Za-z0-9]+$/) }),
  }),
  asyncHandler(async (req, res) => {
    if (!env.PSP_ENABLED) throw ApiError.businessRule("PSP is disabled");
    const { checkoutId } = req.params as { checkoutId: string };
    if (isStripeLive()) {
      const row = await PaymentCheckoutModel.findOne({ pub_id: checkoutId }).select("stripeSessionId").lean();
      if (row?.stripeSessionId) {
        throw ApiError.businessRule("Complete payment on the Stripe Checkout page");
      }
    }
    const result = await completePaymentCheckout(checkoutId, req.authUserId!);
    const meta = result.checkout.metadata as {
      ticketId?: string;
      ticketIds?: string[];
      orderId?: string;
    };
    res.json({
      checkoutId: result.checkout._id,
      status: result.checkout.status,
      ticketId: meta.ticketId,
      ticketIds: meta.ticketIds ?? [],
      orderId: meta.orderId,
      order: "order" in result ? result.order : undefined,
    });
  }),
);
