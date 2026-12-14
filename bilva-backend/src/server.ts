import { closeRedis, connectMongo, disconnectMongo, ensureBucket, env, logger } from "./lib/index.js";
import { buildApp } from "./app.js";
import {
  ensureContentDefaults,
  ensureLandingStorefrontProducts,
  importLandingMedia,
  syncPublicMediaUrls,
} from "./lib/crm/content-bootstrap.js";
import { pollOpenDeliveries } from "./lib/crm/delivery-partner.js";
import { startMetalRateCron, stopMetalRateCron } from "./lib/crm/metal-rate-cron.js";
import { startDomainConsumers } from "./lib/queue/consumers.js";
import { connectKafka, closeKafka } from "./lib/queue/kafka.js";
import { startOutboxDispatcher, stopOutboxDispatcher } from "./lib/queue/outbox.js";

import { expireReservations } from "./lib/commerce/orders.js";
const start = async () => {
  await connectMongo();
  // Redis caches public reads. Kafka carries order, rate, and content events.
  try {
    const { getRedis } = await import("./lib/index.js");
    getRedis();
  } catch (err) {
    logger.warn("redis unavailable", { err: (err as Error).message });
  }
  await connectKafka().catch((err) => logger.warn("kafka unavailable", { err: (err as Error).message }));
  startOutboxDispatcher();
  await startDomainConsumers().catch((err) =>
    logger.warn("domain consumers unavailable", { err: (err as Error).message }),
  );
  await ensureBucket().catch(() => undefined);
  await ensureContentDefaults().catch((err) =>
    logger.warn("content bootstrap failed", { err: (err as Error).message }),
  );
  await ensureLandingStorefrontProducts().catch((err) =>
    logger.warn("storefront product seed failed", { err: (err as Error).message }),
  );
  await importLandingMedia().catch((err) =>
    logger.warn("landing media import failed", { err: (err as Error).message }),
  );
  await syncPublicMediaUrls().catch((err) =>
    logger.warn("landing media URL sync failed", { err: (err as Error).message }),
  );

  const app = buildApp();
  const server = app.listen(env.PORT, () => {
    logger.info("bilva-backend listening", { port: env.PORT, service: env.SERVICE_NAME });
  });
  const deliveryPoll = setInterval(() => {
    void pollOpenDeliveries().catch((err) => logger.warn("Delivery poll failed", { err: String(err) }));
  }, 120_000);
  const expiry = setInterval(
    () => void expireReservations().catch((err) => logger.error("Stock release failed", { err: String(err) })),
    60000,
  );
  startMetalRateCron();

  const shutdown = async (signal: string) => {
    logger.info("bilva-backend shutting down", { signal });
    clearInterval(deliveryPoll);
    clearInterval(expiry);
    stopMetalRateCron();
    stopOutboxDispatcher();
    server.close(() => undefined);
    await Promise.allSettled([disconnectMongo(), closeRedis(), closeKafka()]);
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
};

start().catch((err) => {
  logger.error("bilva-backend failed to start", { err: (err as Error).message });
  process.exit(1);
});
