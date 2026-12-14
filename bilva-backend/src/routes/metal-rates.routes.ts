import { loadStoredRates } from "../lib/crm/sync-metal-rates.js";
import { env } from "../lib/config/env.js";
import { Router } from "express";
import { asyncHandler, rateLimit, BilvaMetalRateModel } from "../lib/index.js";
import { readPublicCache, setPublicCacheHeaders, writePublicCache } from "../lib/cache/public-cache.js";

export const metalRatesPublicRouter = Router();

metalRatesPublicRouter.use(rateLimit({ bucket: "public-metal-rates", windowSeconds: 60, max: 120 }));

metalRatesPublicRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const cacheKey = "rates:all";
    const cached = await readPublicCache<unknown>(cacheKey);
    if (cached) {
      setPublicCacheHeaders(res);
      res.setHeader("X-Cache", "HIT");
      res.json(cached);
      return;
    }
    const rates = await loadStoredRates();
    const body = {
      source: env.METAL_RATE_PROVIDER_URL ? "provider" : "dummy",
      items: rates.map((rate) => ({
        metal: rate.metal,
        purity: rate.purity,
        ratePerGram: rate.ratePerGram,
        currency: rate.currency,
        source: env.METAL_RATE_PROVIDER_URL ? "provider" : "dummy",
        updatedAt: "updatedAt" in rate ? rate.updatedAt : null,
      })),
    };
    await writePublicCache(cacheKey, body);
    setPublicCacheHeaders(res);
    res.setHeader("X-Cache", "MISS");
    res.json(body);
  }),
);
