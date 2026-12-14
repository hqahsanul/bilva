import { logger } from "../logger/index.js";
import { notifyLandingRevalidate } from "../crm/notify-landing-revalidate.js";
import { BilvaInboxModel } from "../models/bilva-inbox.model.js";
import { BilvaOrderHistoryModel } from "../models/bilva-order-history.model.js";
import { BilvaOrderItemModel } from "../models/bilva-order-item.model.js";
import { BilvaOrderModel } from "../models/bilva-order.model.js";
import { startKafkaConsumer } from "./kafka.js";

function isDuplicate(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: number }).code === 11000;
}

/**
 * Claim the event before doing the work. A second Kafka delivery returns immediately.
 * If the work throws, the claim is released so the retry can run it again.
 */
export async function applyOnce(eventId: string, kind: string, work: () => Promise<void>) {
  try {
    await BilvaInboxModel.create({ eventId, kind, status: "processing" });
  } catch (err) {
    if (isDuplicate(err)) return;
    throw err;
  }
  try {
    await work();
    await BilvaInboxModel.updateOne({ eventId }, { $set: { status: "done" } });
  } catch (err) {
    await BilvaInboxModel.deleteOne({ eventId, status: "processing" });
    throw err;
  }
}

async function reconcileOrder(payload: { orderId?: string }) {
  const orderId = payload.orderId?.trim();
  if (!orderId) return;
  const order = await BilvaOrderModel.findOne({ orderId });
  if (!order) throw new Error(`order ${orderId} is not visible yet`);

  const items = await BilvaOrderItemModel.find({ orderId: order._id }).lean();
  if (!items.length) throw new Error(`order ${orderId} has no lines yet`);

  const sum =
    Math.round(
      (items.reduce((total, item) => total + item.lineTotal, 0) + order.packaging + order.insurance) * 100,
    ) / 100;
  if (sum !== order.totalAmount) {
    logger.warn("order total did not match its lines", {
      orderId,
      stored: order.totalAmount,
      lines: sum,
    });
    throw new Error("Order totals require reconciliation");
  }

  if (order.checkoutKey) return;
  const noted = await BilvaOrderHistoryModel.findOne({
    orderId: order._id,
    title: "Website order placed",
  }).lean();
  if (!noted) {
    await BilvaOrderHistoryModel.create({
      orderId: order._id,
      title: "Website order placed",
      detail: `${items.length} line(s), total ${sum}`,
      at: new Date(),
      kind: "customer",
      createdBy: "outbox",
    });
  }
}

async function applyEvent(kind: string, payload: Record<string, unknown>) {
  if (kind === "order") {
    await reconcileOrder(payload as { orderId?: string });
    return;
  }
  if (kind === "metal-rate" || kind === "content") {
    const pageKey = typeof payload.pageKey === "string" ? payload.pageKey : undefined;
    notifyLandingRevalidate(pageKey);
  }
}

export async function startDomainConsumers() {
  const handle = (eventId: string, kind: string, payload: unknown) =>
    applyOnce(eventId, kind, () => applyEvent(kind, (payload ?? {}) as Record<string, unknown>));

  await startKafkaConsumer((message) => handle(message.eventId, message.kind, message.payload)).catch((err) =>
    logger.warn("kafka consumer unavailable", { err: (err as Error).message }),
  );
}
