import crypto from "crypto";
import { WebhookEndpointModel } from "../models/webhook-endpoint.model.js";
import { WebhookDeliveryModel } from "../models/webhook-delivery.model.js";
import { logger } from "../logger/index.js";

/**
 * Dispatches a webhook event to all matching active endpoints for a user.
 * Non-blocking: failures are logged and recorded in WebhookDelivery.
 */
export async function dispatchWebhook(opts: {
  userId: string;
  eventType: string;
  payload: Record<string, unknown>;
}) {
  const endpoints = await WebhookEndpointModel.find({
    userId: opts.userId,
    active: true,
    $or: [
      { events: { $size: 0 } }, // subscribed to all
      { events: opts.eventType },
    ],
  }).lean();

  for (const ep of endpoints) {
    const body = JSON.stringify({
      id: crypto.randomUUID(),
      type: opts.eventType,
      created: new Date().toISOString(),
      data: opts.payload,
    });

    const signature = crypto
      .createHmac("sha256", ep.secret)
      .update(body)
      .digest("hex");

    const delivery = await WebhookDeliveryModel.create({
      endpointId: ep._id,
      eventType: opts.eventType,
      payload: opts.payload,
      status: "pending",
    });

    // Fire-and-forget HTTP POST
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      const res = await fetch(ep.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BILVA-Signature": `sha256=${signature}`,
          "X-BILVA-Event": opts.eventType,
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      await WebhookDeliveryModel.updateOne(
        { _id: delivery._id },
        {
          $set: {
            responseStatus: res.status,
            responseBody: (await res.text()).slice(0, 5000),
            status: res.ok ? "success" : "failed",
            deliveredAt: new Date(),
          },
        },
      );
    } catch (err: any) {
      logger.warn("Webhook delivery failed", {
        endpointId: ep._id,
        url: ep.url,
        error: err.message,
      });
      await WebhookDeliveryModel.updateOne(
        { _id: delivery._id },
        {
          $set: {
            status: "failed",
            responseBody: err.message?.slice(0, 5000),
            nextRetryAt: new Date(Date.now() + 5 * 60 * 1000), // retry in 5min
          },
        },
      );
    }
  }
}
