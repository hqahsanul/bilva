import {
  closeRabbit,
  closeRedis,
  connectMongo,
  connectRabbit,
  disconnectMongo,
  ensureBucket,
  env,
  logger,
} from "./lib/index.js";
import { buildApp } from "./app.js";
import {
  ensureContentDefaults,
  ensureLandingStorefrontProducts,
  importLandingMedia,
  syncPublicMediaUrls,
} from "./lib/crm/content-bootstrap.js";
import { pollOpenDeliveries } from "./lib/crm/delivery-partner.js";

const start = async () => {
  await connectMongo();
  // Redis/Rabbit/S3 are optional helpers — soft-fail so local CRM can boot with Mongo only.
  try {
    const { getRedis } = await import("./lib/index.js");
    getRedis();
  } catch (err) {
    logger.warn("redis unavailable", { err: (err as Error).message });
  }
  await connectRabbit().catch((err) =>
    logger.warn("rabbitmq unavailable", { err: (err as Error).message }),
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
    logger.info("landing-backend listening", { port: env.PORT, service: env.SERVICE_NAME });
  });
  const deliveryPoll = setInterval(() => {
    void pollOpenDeliveries();
  }, 120_000);

  const shutdown = async (signal: string) => {
    logger.info("landing-backend shutting down", { signal });
    clearInterval(deliveryPoll);
    server.close(() => undefined);
    await Promise.allSettled([disconnectMongo(), closeRedis(), closeRabbit()]);
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
};

start().catch((err) => {
  logger.error("landing-backend failed to start", { err: (err as Error).message });
  process.exit(1);
});
