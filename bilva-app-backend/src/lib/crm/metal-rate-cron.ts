import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { syncMetalRates } from "./sync-metal-rates.js";

let timer: NodeJS.Timeout | null = null;
let running = false;

async function tick() {
  if (running) return;
  running = true;
  try {
    await syncMetalRates({ reason: "cron" });
  } catch (err) {
    logger.warn("metal rate cron failed", { err: (err as Error).message });
  } finally {
    running = false;
  }
}

/** Fetch metal rates on a fixed interval (default every 4 hours). */
export function startMetalRateCron() {
  if (timer) return;
  const ms = env.METAL_RATE_CRON_MS;
  // First pull shortly after boot so the storefront is not waiting a full interval.
  setTimeout(() => {
    void tick();
  }, 15_000).unref?.();
  timer = setInterval(() => {
    void tick();
  }, ms);
  timer.unref?.();
  logger.info("metal rate cron started", { everyMs: ms });
}

export function stopMetalRateCron() {
  if (timer) clearInterval(timer);
  timer = null;
}
