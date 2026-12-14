import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { BilvaMetalRateModel } from "../models/bilva-metal-rate.model.js";
import { enqueueOutbox } from "../queue/outbox.js";
import { notifyLandingRevalidate } from "./notify-landing-revalidate.js";
import { fetchProviderMetalRates, type ProviderMetalRate } from "./metal-rate-provider.js";

export type StoredMetalRate = {
  metal: string;
  purity: string;
  ratePerGram: number;
  currency?: string;
};

let syncing: Promise<StoredMetalRate[]> | null = null;

async function upsertRates(rates: ProviderMetalRate[], updatedBy: string) {
  let changed = 0;
  for (const rate of rates) {
    const existing = await BilvaMetalRateModel.findOne({
      metal: rate.metal,
      purity: rate.purity,
    }).lean();
    const next = await BilvaMetalRateModel.findOneAndUpdate(
      { metal: rate.metal, purity: rate.purity },
      {
        $set: {
          ratePerGram: rate.ratePerGram,
          currency: rate.currency,
          updatedBy,
        },
        $setOnInsert: { metal: rate.metal, purity: rate.purity },
      },
      { upsert: true, new: true },
    ).lean();

    const moved = !existing || Math.abs((existing.ratePerGram ?? 0) - rate.ratePerGram) >= 0.01;
    if (!moved || !next) continue;
    changed += 1;
    await enqueueOutbox({
      eventId: `rate:${next.metal}:${next.purity}:${next.updatedAt?.getTime() ?? Date.now()}`,
      kind: "metal-rate",
      aggregateId: `${next.metal}:${next.purity}`,
      payload: {
        metal: next.metal,
        purity: next.purity,
        ratePerGram: next.ratePerGram,
        source: updatedBy,
      },
    }).catch((err) => {
      logger.warn("metal rate outbox enqueue failed", {
        metal: next.metal,
        purity: next.purity,
        err: (err as Error).message,
      });
    });
  }
  if (changed) notifyLandingRevalidate();
  return changed;
}

export async function loadStoredRates(): Promise<StoredMetalRate[]> {
  const rows = await BilvaMetalRateModel.find({
    updatedAt: { $gte: new Date(Date.now() - Math.max(env.METAL_RATE_CRON_MS * 2, 3600000)) },
  }).lean();
  if (!env.METAL_RATE_PROVIDER_URL && (env.METAL_RATE_FETCH_ON_ORDER || !rows.length))
    return (await fetchProviderMetalRates()).rates;
  return rows.map((row) => ({
    metal: row.metal,
    purity: row.purity,
    ratePerGram: row.ratePerGram,
    currency: row.currency,
    updatedAt: row.updatedAt,
  }));
}

/**
 * Pull rates from the third-party (or dummy) provider, write them to Mongo,
 * and return the stored rows used for pricing.
 */
export async function syncMetalRates(input: { reason: "cron" | "order" }): Promise<StoredMetalRate[]> {
  if (syncing) return syncing;

  syncing = (async () => {
    try {
      const { rates, source } = await fetchProviderMetalRates();
      const changed = await upsertRates(rates, `provider:${source}:${input.reason}`);
      logger.info("metal rates synced", {
        reason: input.reason,
        source,
        count: rates.length,
        changed,
      });
      return rates;
    } catch (err) {
      logger.warn("metal rate sync failed; using stored rates", {
        reason: input.reason,
        err: (err as Error).message,
      });
      return loadStoredRates();
    } finally {
      syncing = null;
    }
  })();

  return syncing;
}

/** Place-order path: refresh when enabled, otherwise read Mongo only. */
export async function ratesForOrderPricing(): Promise<StoredMetalRate[]> {
  if (env.METAL_RATE_FETCH_ON_ORDER) {
    return syncMetalRates({ reason: "order" });
  }
  return loadStoredRates();
}
