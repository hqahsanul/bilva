import mongoose from "mongoose";
import { recordEvent } from "../commerce/orders.js";
import { timingSafeEqual } from "node:crypto";
import { ApiError } from "../errors/index.js";
import { logger } from "../logger/index.js";
import { BILVA_FULFILMENT_STATUSES, BilvaOrderModel, type BilvaOrder } from "../models/bilva-order.model.js";
import { env } from "../config/env.js";
import { getOrCreateBilvaSettings, type BilvaSettings } from "../models/bilva-settings.model.js";

type Fulfilment = (typeof BILVA_FULFILMENT_STATUSES)[number];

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
  const direct = BILVA_FULFILMENT_STATUSES.find((status) => status.toLowerCase() === raw.trim().toLowerCase());
  if (direct) return direct;
  return STATUS_ALIASES[raw.trim().toLowerCase()] ?? null;
}

export function secretsMatch(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

type Shipment = {
  trackingNumber?: string | null;
  fulfilmentStatus?: Fulfilment | null;
  note?: string;
  source: "admin" | "webhook" | "poll";
  createdBy?: string;
  notify?: boolean;
  courierName?: string;
  dispatchDate?: string;
  shippingService?: string;
};
const transitions: Record<string, string[]> = {
  New: ["Packing"],
  Packing: ["Ready to pack", "Packed"],
  "Ready to pack": ["Packed"],
  Packed: ["Ready to ship", "Shipped"],
  "Ready to ship": ["Shipped"],
  Shipped: ["Delivered"],
};
export async function moveOrder(orderId: string, input: Shipment) {
  const order = await BilvaOrderModel.findOne({ orderId });
  if (!order) throw ApiError.notFound("Order not found");
  if (order.paymentMode === "simulation" && env.PAYMENT_PROVIDER !== "simulation")
    throw ApiError.conflict("Test shipments are disabled");
  if (order.paymentStatus !== "Paid") throw ApiError.conflict("Confirm payment before fulfilment");
  if (input.source !== "admin" && order.deliveryMode !== "partner")
    throw ApiError.conflict("Order uses manual delivery");
  const status = input.fulfilmentStatus || order.fulfilmentStatus;
  if (["Cancelled", "Returned"].includes(status) || ["Cancelled", "Returned"].includes(order.fulfilmentStatus))
    throw ApiError.conflict("Order closed");
  if (
    input.source !== "admin" &&
    input.trackingNumber &&
    order.trackingNumber &&
    input.trackingNumber !== order.trackingNumber
  )
    throw ApiError.conflict("Tracking number mismatch");
  if (order.fulfilmentStatus !== status && !transitions[order.fulfilmentStatus]?.includes(status))
    throw ApiError.conflict("Cannot change " + order.fulfilmentStatus + " to " + status);
  const tracking = input.trackingNumber?.trim() || order.trackingNumber;
  if (status === order.fulfilmentStatus && tracking === order.trackingNumber) return order;
  if (status === "Shipped" && order.deliveryMode === "partner" && !tracking)
    throw ApiError.badRequest("Enter partner tracking number");
  if (order.fulfilmentStatus === "Delivered") throw ApiError.conflict("Already delivered");
  order.fulfilmentStatus = status;
  if (tracking) order.trackingNumber = tracking;
  order.deliveryStatusUpdatedAt = new Date();
  if (input.courierName) order.courierName = input.courierName;
  if (input.dispatchDate) order.dispatchDate = input.dispatchDate;
  if (input.shippingService) order.shippingService = input.shippingService;
  await order.save();
  await recordEvent(
    order,
    status,
    [input.courierName, tracking, input.note].filter(Boolean).join(" · ") || "Status changed to " + status,
    input.createdBy,
    input.notify ?? true,
  );
  return order;
}
export async function applyDeliveryUpdate(order: BilvaOrder, input: Shipment) {
  return mongoose.connection.transaction(() => moveOrder(order.orderId, input));
}
async function readPartnerStatus(settings: BilvaSettings, trackingNumber: string, orderId: string) {
  const url = new URL(settings.deliveryStatusUrl || "");
  if (url.protocol !== "https:" || url.origin !== process.env.DELIVERY_PARTNER_ORIGIN) {
    throw ApiError.badRequest("Configure a trusted HTTPS partner origin first.");
  }
  url.searchParams.set("trackingNumber", trackingNumber);
  url.searchParams.set("orderId", orderId);
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Partner status request failed (${response.status})`);
  const body = (await response.json()) as { status?: string; fulfilmentStatus?: string };
  const raw = body.fulfilmentStatus || body.status || "";
  const status = parseDeliveryStatus(raw);
  if (!status) throw new Error(`Partner returned an unknown status: ${raw || "empty"}`);
  return status;
}

export async function pollOrderDelivery(orderId: string) {
  const settings = await getOrCreateBilvaSettings();
  if (!settings.deliveryByPartner) throw ApiError.businessRule("Delivery partner is turned off in Settings.");
  if (!settings.deliveryStatusUrl) throw ApiError.businessRule("Add a delivery status URL in Settings to poll.");
  const order = await BilvaOrderModel.findOne({ orderId });
  if (!order) throw ApiError.notFound("Order not found");
  if (!order.trackingNumber) throw ApiError.badRequest("Add a tracking number before checking the partner.");
  const status = await readPartnerStatus(settings, order.trackingNumber, order.orderId);
  await applyDeliveryUpdate(order, { fulfilmentStatus: status, source: "poll" });
  return order;
}

export async function pollOpenDeliveries() {
  const settings = await getOrCreateBilvaSettings();
  if (!settings.deliveryByPartner || !settings.deliveryStatusUrl) return;
  const orders = await BilvaOrderModel.find({
    deliveryMode: "partner",
    paymentStatus: "Paid",
    trackingNumber: { $exists: true, $nin: [null, ""] },
    fulfilmentStatus: "Shipped",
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
