import { logger } from "../logger/index.js";
import { BilvaOutboxModel } from "../models/bilva-outbox.model.js";
import { BilvaOrderModel } from "../models/bilva-order.model.js";
import { KafkaTopics, publishKafkaEvent } from "./kafka.js";

const MAX_ATTEMPTS = 20;

export type OutboxKind = "order" | "metal-rate" | "content";

export async function enqueueOutbox(input: {
  eventId: string;
  kind: OutboxKind;
  aggregateId: string;
  payload: Record<string, unknown>;
}) {
  const kafkaTopic =
    input.kind === "order"
      ? KafkaTopics.orders
      : input.kind === "metal-rate"
        ? KafkaTopics.metalRates
        : KafkaTopics.landingContent;

  await BilvaOutboxModel.updateOne(
    { eventId: input.eventId },
    {
      $setOnInsert: {
        eventId: input.eventId,
        kind: input.kind,
        aggregateId: input.aggregateId,
        kafkaTopic,
        payload: input.payload,
        attempts: 0,
        lastError: "",
        kafkaPublishedAt: null,
      },
    },
    { upsert: true },
  );
}

/** Orders saved without an outbox row are picked up here so the event log cannot miss them. */
async function backfillWebsiteOrders() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const orders = await BilvaOrderModel.find({
    channel: "Website",
    checkoutKey: { $exists: false },
    createdAt: { $gte: since },
  })
    .sort({ createdAt: -1 })
    .select("orderId totalAmount paymentStatus fulfilmentStatus")
    .lean();
  for (const order of orders) {
    const eventId = `order:${order.orderId}`;
    const existing = await BilvaOutboxModel.exists({ eventId });
    if (existing) continue;
    await enqueueOutbox({
      eventId,
      kind: "order",
      aggregateId: order.orderId,
      payload: {
        orderId: order.orderId,
        totalAmount: order.totalAmount,
        paymentStatus: order.paymentStatus,
        fulfilmentStatus: order.fulfilmentStatus,
      },
    });
  }
}

let checkedLegacyOrders = false;
export async function pumpOutbox() {
  if (!checkedLegacyOrders)
    await backfillWebsiteOrders()
      .then(() => {
        checkedLegacyOrders = true;
      })
      .catch((err) => logger.warn("order outbox backfill failed", { err: (err as Error).message }));

  const pending = await BilvaOutboxModel.find({
    attempts: { $lt: MAX_ATTEMPTS },
    kafkaPublishedAt: null,
  })
    .sort({ createdAt: 1 })
    .limit(20);

  for (const row of pending) {
    try {
      await publishKafkaEvent({
        topic: row.kafkaTopic,
        key: row.aggregateId,
        eventId: row.eventId,
        kind: row.kind,
        payload: row.payload,
      });
      row.kafkaPublishedAt = new Date();
      row.lastError = "";
      await row.save();
    } catch (err) {
      row.attempts += 1;
      row.lastError = (err as Error).message.slice(0, 300);
      await row.save().catch(() => undefined);
      logger.warn("outbox publish failed", { eventId: row.eventId, err: row.lastError });
    }
  }
}

let timer: NodeJS.Timeout | null = null;
let pumping = false;

export function startOutboxDispatcher() {
  if (timer) return;
  timer = setInterval(() => {
    if (pumping) return;
    pumping = true;
    void pumpOutbox().finally(() => {
      pumping = false;
    });
  }, 2000);
  timer.unref?.();
}

export function stopOutboxDispatcher() {
  if (timer) clearInterval(timer);
  timer = null;
}
