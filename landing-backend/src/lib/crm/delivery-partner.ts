import { timingSafeEqual } from "node:crypto";
import { ApiError } from "../errors/index.js";
import { logger } from "../logger/index.js";
import {
  BILWA_FULFILMENT_STATUSES,
  BilwaOrderModel,
  type BilwaOrder,
} from "../models/bilwa-order.model.js";
import { BilwaOrderHistoryModel } from "../models/bilwa-order-history.model.js";
import { getOrCreateBilwaSettings, type BilwaSettings } from "../models/bilwa-settings.model.js";

type Fulfilment = (typeof BILWA_FULFILMENT_STATUSES)[number];

const STATUS_ALIASES: Record<string, Fulfilment> = {
  new: "New",
  packing: "Packing",
  "ready to pack": "Ready to pack",
  ready_to_pack: "Ready to pack",
  "ready to ship": "Ready to ship",
  ready_to_ship: "Ready to ship",
  packed: "Packed",
  shipped: "Shipped",
  dispatch: "Shipped",
  dispatched: "Shipped",
  in_transit: "Shipped",
  "in transit": "Shipped",
  out_for_delivery: "Shipped",
  "out for delivery": "Shipped",
  delivered: "Delivered",
};

export function parseDeliveryStatus(raw: string): Fulfilment | null {
  const direct = BILWA_FULFILMENT_STATUSES.find((status) => status.toLowerCase() === raw.trim().toLowerCase());
  if (direct) return direct;
  return STATUS_ALIASES[raw.trim().toLowerCase()] ?? null;
}

export function secretsMatch(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

export async function applyDeliveryUpdate(
  order: BilwaOrder & { save: () => Promise<unknown> },
  input: {
    trackingNumber?: string | null;
    fulfilmentStatus?: Fulfilment | null;
    note?: string;
    source: "admin" | "webhook" | "poll";
    createdBy?: string;
  },
) {
  const settings = await getOrCreateBilwaSettings();
  const previousStatus = order.fulfilmentStatus;
  const previousTracking = order.trackingNumber ?? "";
  if (input.trackingNumber != null) order.trackingNumber = input.trackingNumber.trim();
  if (input.fulfilmentStatus) order.fulfilmentStatus = input.fulfilmentStatus;
  if (settings.deliveryByPartner && settings.deliveryPartnerName) {
    order.courierName = settings.deliveryPartnerName;
  } else if (!order.courierName) {
    order.courierName = "Delivery partner";
  }
  const changed =
    order.fulfilmentStatus !== previousStatus || (order.trackingNumber ?? "") !== previousTracking;
  if (!changed && input.source !== "admin") return order;
  order.deliveryStatusUpdatedAt = new Date();
  await order.save();
  const who =
    input.source === "admin" ? "Admin" : input.source === "webhook" ? "Delivery partner webhook" : "Delivery partner poll";
  await BilwaOrderHistoryModel.create({
    orderId: order._id,
    title: order.fulfilmentStatus,
    detail:
      input.note?.trim() ||
      `${who} set ${order.fulfilmentStatus}${order.trackingNumber ? ` · tracking ${order.trackingNumber}` : ""}.`,
    at: new Date(),
    kind: "staff",
    createdBy: input.createdBy,
  });
  return order;
}

async function readPartnerStatus(settings: BilwaSettings, trackingNumber: string, orderId: string) {
  const url = new URL(settings.deliveryStatusUrl || "");
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw ApiError.badRequest("Delivery status URL must start with http or https.");
  }
  url.searchParams.set("trackingNumber", trackingNumber);
  url.searchParams.set("orderId", orderId);
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Partner status request failed (${response.status})`);
  const body = (await response.json()) as { status?: string; fulfilmentStatus?: string };
  const raw = body.fulfilmentStatus || body.status || "";
  const status = parseDeliveryStatus(raw);
  if (!status) throw new Error(`Partner returned an unknown status: ${raw || "empty"}`);
  return status;
}

export async function pollOrderDelivery(orderId: string) {
  const settings = await getOrCreateBilwaSettings();
  if (!settings.deliveryByPartner) throw ApiError.businessRule("Delivery partner is turned off in Settings.");
  if (!settings.deliveryStatusUrl) throw ApiError.businessRule("Add a delivery status URL in Settings to poll.");
  const order = await BilwaOrderModel.findOne({ orderId });
  if (!order) throw ApiError.notFound("Order not found");
  if (!order.trackingNumber) throw ApiError.badRequest("Add a tracking number before checking the partner.");
  const status = await readPartnerStatus(settings, order.trackingNumber, order.orderId);
  await applyDeliveryUpdate(order, { fulfilmentStatus: status, source: "poll" });
  return order;
}

export async function pollOpenDeliveries() {
  const settings = await getOrCreateBilwaSettings();
  if (!settings.deliveryByPartner || !settings.deliveryStatusUrl) return;
  const orders = await BilwaOrderModel.find({
    trackingNumber: { $exists: true, $nin: [null, ""] },
    fulfilmentStatus: { $in: ["Packed", "Ready to ship", "Shipped"] },
  }).limit(40);
  for (const order of orders) {
    try {
      if (!order.trackingNumber) continue;
      const status = await readPartnerStatus(settings, order.trackingNumber, order.orderId);
      await applyDeliveryUpdate(order, { fulfilmentStatus: status, source: "poll" });
    } catch (err) {
      logger.warn("delivery poll skipped", {
        orderId: order.orderId,
        err: err instanceof Error ? err.message : "poll failed",
      });
    }
  }
}
