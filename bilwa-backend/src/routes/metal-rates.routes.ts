import { Router } from "express";
import { asyncHandler, rateLimit, BilwaMetalRateModel } from "../lib/index.js";
import {
  readPublicCache,
  setPublicCacheHeaders,
  writePublicCache,
} from "../lib/cache/public-cache.js";

export const metalRatesPublicRouter = Router();

metalRatesPublicRouter.use(
  rateLimit({ bucket: "public-metal-rates", windowSeconds: 60, max: 120 }),
);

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
    const rates = await BilwaMetalRateModel.find({}).sort({ metal: 1, purity: 1 }).lean();
    const body = {
      items: rates.map((rate) => ({
        metal: rate.metal,
        purity: rate.purity,
        ratePerGram: rate.ratePerGram,
        currency: rate.currency,
        updatedAt: rate.updatedAt ?? null,
      })),
    };
    await writePublicCache(cacheKey, body);
    setPublicCacheHeaders(res);
    res.setHeader("X-Cache", "MISS");
    res.json(body);
  }),
);
