import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

let client: Redis | null = null;

export const getRedis = (): Redis => {
  if (client) return client;
  const c = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: false,
    enableAutoPipelining: true,
  });
  c.on("error", (err: Error) => logger.error("redis error", { err: err.message }));
  c.on("connect", () => logger.info("redis connected"));
  client = c;
  return c;
};

export const redisHealth = async (): Promise<boolean> => {
  try {
    const r = getRedis();
    const pong = await r.ping();
    return pong === "PONG";
  } catch {
    return false;
  }
};

export const closeRedis = async () => {
  if (client) {
    await client.quit();
    client = null;
  }
};

export type { Redis };
