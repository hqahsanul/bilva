import type { Types } from "mongoose";
import type { Request } from "express";
import { customAlphabet } from "nanoid";
import { ApiError } from "../errors/index.js";
import { EventModel } from "../models/event.model.js";
import { EventScannerTokenModel } from "../models/event-scanner-token.model.js";
import { TicketModel } from "../models/ticket.model.js";
import { TicketTierModel } from "../models/ticket-tier.model.js";
import { hashEventScannerToken, verifyEventScannerToken } from "../utils/event-scanner-token.js";
import {
  parseCheckedInPassQr,
  rotatingTicketQrMatches,
  verifyCheckedInPassViewToken,
  verifyTicketQrPayload,
} from "../utils/ticket-qr.js";
import { publishEventLiveUpdate } from "./event-live.js";
import { ownsEvent, resolveOwnerScope } from "./event-organizer.js";

const mkPlain = customAlphabet("23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ", 32);

export function scannerTokenFromRequest(req: Request): string | undefined {
  const h = req.headers["x-event-scanner-token"];
  if (typeof h === "string" && h.trim()) return h.trim().slice(0, 128);
  if (Array.isArray(h) && typeof h[0] === "string" && h[0].trim()) return h[0].trim().slice(0, 128);
  return undefined;
}

/** Organizer JWT or valid `X-Event-Scanner-Token` for this event. */
export async function assertEventCheckInAccess(
  req: Request,
  eventId: Types.ObjectId,
  event: { ownerBrandId?: string | null; ownerCreatorId?: string | null; status?: string },
): Promise<"organizer" | "scanner"> {
  const plain = scannerTokenFromRequest(req);
  if (plain) {
    const rows = await EventScannerTokenModel.find({
      eventId,
      revokedAt: { $exists: false },
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }).lean();
    const match = rows.find((r) => verifyEventScannerToken(plain, r.tokenHash));
    if (!match) throw ApiError.forbidden("Invalid or expired scanner token");
    return "scanner";
  }
  if (!req.user) throw ApiError.unauthorized();
  const scope = await resolveOwnerScope(req.user);
  if (!ownsEvent(event, scope)) throw ApiError.notFound("Event not found");
  return "organizer";
}

export type CheckInResult = {
  ticketId: string;
  tierId: string;
  userId: string;
  checkedInAt: Date;
  alreadyCheckedIn: boolean;
  holderFullName?: string;
  customAnswers?: Array<{ questionId: string; value: any }>;
};

export type TicketScanPreview = {
  ticketId: string;
  tierId: string;
  tierName: string;
  holderFullName?: string;
  holderAge?: number;
  vipTag?: boolean;
  alreadyCheckedIn: boolean;
  checkedInAt?: Date;
  status: string;
  customAnswers: Array<{ questionId: string; label: string; value: unknown }>;
  eventTitle?: string;
  eventStartsAt?: string;
  eventSlug?: string;
};

type EventQuestion = { id: string; label: string };

async function ticketFromQrPayload(eventId: Types.ObjectId, qrPayload: string) {
  const passQr = parseCheckedInPassQr(qrPayload);
  if (passQr) {
    if (!verifyCheckedInPassViewToken(passQr.ticketId, passQr.token)) {
      throw ApiError.badRequest("Invalid QR payload");
    }
    const ticket = await TicketModel.findOne({ pub_id: passQr.ticketId });
    if (!ticket) throw ApiError.notFound("Ticket not found");
    if (!ticket.checkedInAt) throw ApiError.businessRule("This pass is not checked in yet — scan the live door QR");
    if (!ticket.eventId.equals(eventId)) throw ApiError.badRequest("This ticket is for a different event");
    if (ticket.status !== "confirmed") {
      throw ApiError.businessRule("This ticket is not valid for check-in");
    }
    return ticket;
  }

  const parsed = verifyTicketQrPayload(qrPayload);
  if (!parsed) throw ApiError.badRequest("Invalid QR payload");

  const ticket = await TicketModel.findOne({ pub_id: parsed.ticketId });
  if (!ticket) throw ApiError.notFound("Ticket not found");
  if (parsed.kind === "static") {
    if (ticket.checkInCode !== parsed.checkInCode) throw ApiError.notFound("Ticket not found");
  } else if (!rotatingTicketQrMatches(ticket.pub_id, ticket.checkInCode, parsed.window, parsed.sig)) {
    throw ApiError.badRequest("QR expired — ask the guest to show a fresh code");
  }
  if (!ticket.eventId.equals(eventId)) throw ApiError.badRequest("This ticket is for a different event");
  if (ticket.status !== "confirmed") {
    throw ApiError.businessRule("This ticket is not valid for check-in");
  }
  return ticket;
}

async function buildScanPreview(
  ticket: {
    pub_id: string;
    eventId: Types.ObjectId;
    tierId: Types.ObjectId;
    holderFullName?: string | null;
    holderAge?: number | null;
    vipTag?: boolean | null;
    checkedInAt?: Date | null;
    status: string;
    customAnswers?: Array<{ questionId: string; value: unknown }>;
  },
  questions: EventQuestion[] | undefined,
): Promise<TicketScanPreview> {
  const [tier, event] = await Promise.all([
    TicketTierModel.findById(ticket.tierId).select("pub_id name").lean(),
    EventModel.findById(ticket.eventId).select("title slug startsAt").lean(),
  ]);
  const labels = new Map((questions ?? []).map((q) => [q.id, q.label]));
  return {
    ticketId: ticket.pub_id,
    tierId: tier?.pub_id ?? String(ticket.tierId),
    tierName: tier?.name ?? "Admission",
    holderFullName: ticket.holderFullName ?? undefined,
    holderAge: ticket.holderAge ?? undefined,
    vipTag: ticket.vipTag ?? undefined,
    alreadyCheckedIn: Boolean(ticket.checkedInAt),
    checkedInAt: ticket.checkedInAt ?? undefined,
    status: ticket.status,
    customAnswers: (ticket.customAnswers ?? []).map((a) => ({
      questionId: a.questionId,
      label: labels.get(a.questionId) ?? a.questionId,
      value: a.value,
    })),
    eventTitle: event?.title,
    eventStartsAt: event?.startsAt ? new Date(event.startsAt).toISOString() : undefined,
    eventSlug: event?.slug,
  };
}

export async function previewTicketFromQr(
  eventId: Types.ObjectId,
  qrPayload: string,
  questions?: EventQuestion[],
): Promise<TicketScanPreview> {
  const ticket = await ticketFromQrPayload(eventId, qrPayload);
  return buildScanPreview(ticket, questions);
}

export async function performTicketCheckIn(
  eventId: Types.ObjectId,
  opts: { qrPayload?: string; ticketId?: string },
): Promise<CheckInResult> {
  const ticket = opts.ticketId
    ? await TicketModel.findOne({ pub_id: opts.ticketId })
    : opts.qrPayload
      ? await ticketFromQrPayload(eventId, opts.qrPayload)
      : null;
  if (!ticket) throw ApiError.badRequest("Scan a ticket QR first");
  if (opts.ticketId) {
    if (!ticket.eventId.equals(eventId)) throw ApiError.badRequest("This ticket is for a different event");
    if (ticket.status !== "confirmed") {
      throw ApiError.businessRule("This ticket is not valid for check-in");
    }
  }

  if (ticket.checkedInAt) {
    return {
      ticketId: ticket.pub_id,
      tierId: String(ticket.tierId),
      userId: String(ticket.userId),
      checkedInAt: ticket.checkedInAt,
      alreadyCheckedIn: true,
      holderFullName: ticket.holderFullName ?? undefined,
      customAnswers: ticket.customAnswers,
    };
  }

  ticket.checkedInAt = new Date();
  await ticket.save();
  const result = {
    ticketId: ticket.pub_id,
    tierId: String(ticket.tierId),
    userId: String(ticket.userId),
    checkedInAt: ticket.checkedInAt,
    alreadyCheckedIn: false as const,
    holderFullName: ticket.holderFullName ?? undefined,
    customAnswers: ticket.customAnswers,
  };
  void publishEventLiveUpdate(eventId, "check_in", {
    ticketId: result.ticketId,
    tierId: result.tierId,
    userId: result.userId,
    checkedInAt: result.checkedInAt.toISOString(),
  }).catch(() => undefined);
  return result;
}

export function generateScannerPlainToken(): string {
  return `est_${mkPlain()}`;
}

export { hashEventScannerToken };

export async function touchScannerTokenLastUsed(eventId: Types.ObjectId, plain: string): Promise<void> {
  const rows = await EventScannerTokenModel.find({
    eventId,
    revokedAt: { $exists: false },
    $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  }).lean();
  const match = rows.find((r) => verifyEventScannerToken(plain, r.tokenHash));
  if (match) await EventScannerTokenModel.updateOne({ _id: match._id }, { $set: { lastUsedAt: new Date() } });
}
