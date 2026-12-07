import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

/** Fallback mid-market style rates when CurrencyBeacon is unavailable. */
const FALLBACK_TO_INR: Record<string, number> = {
  USD: 96,
  EUR: 110,
  GBP: 130,
  INR: 1,
};

export type FxConvertResult = {
  value: number;
  rate: number;
  source: "live" | "fallback";
  from: string;
  to: string;
  amount: number;
};

const rateCache = new Map<string, { rate: number; expiresAt: number }>();
const CACHE_TTL_MS = 60 * 60 * 1000;

function fallbackConvert(from: string, to: string, amount: number): FxConvertResult | null {
  if (to === "INR" && FALLBACK_TO_INR[from] != null) {
    const rate = FALLBACK_TO_INR[from]!;
    return {
      value: Math.round(amount * rate * 100) / 100,
      rate,
      source: "fallback",
      from,
      to,
      amount,
    };
  }
  if (from === "INR" && FALLBACK_TO_INR[to] != null && FALLBACK_TO_INR[to]! > 0) {
    const rate = 1 / FALLBACK_TO_INR[to]!;
    return {
      value: Math.round(amount * rate * 100) / 100,
      rate,
      source: "fallback",
      from,
      to,
      amount,
    };
  }
  // e.g. EUR → USD via INR cross when live API is down
  if (FALLBACK_TO_INR[from] != null && FALLBACK_TO_INR[to] != null && FALLBACK_TO_INR[to]! > 0) {
    const rate = FALLBACK_TO_INR[from]! / FALLBACK_TO_INR[to]!;
    return {
      value: Math.round(amount * rate * 100) / 100,
      rate,
      source: "fallback",
      from,
      to,
      amount,
    };
  }
  return null;
}

/**
 * Convert `amount` from `from` → `to` via CurrencyBeacon.
 * On failure (or missing API key), uses fixed INR fallbacks: USD 96, EUR 110, GBP 130.
 */
export async function convertCurrency(opts: {
  from: string;
  to: string;
  amount: number;
}): Promise<FxConvertResult> {
  const from = opts.from.trim().toUpperCase();
  const to = opts.to.trim().toUpperCase();
  const amount = opts.amount;

  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid amount for FX conversion");
  }
  if (from === to) {
    return { value: amount, rate: 1, source: "live", from, to, amount };
  }

  const cacheKey = `${from}:${to}`;
  const cached = rateCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      value: Math.round(amount * cached.rate * 100) / 100,
      rate: cached.rate,
      source: "live",
      from,
      to,
      amount,
    };
  }

  const apiKey = env.CURRENCYBEACON_API_KEY?.trim();
  if (apiKey) {
    try {
      const url = new URL("https://api.currencybeacon.com/v1/convert");
      url.searchParams.set("api_key", apiKey);
      url.searchParams.set("from", from);
      url.searchParams.set("to", to);
      url.searchParams.set("amount", String(amount));

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8_000);
      const res = await fetch(url.toString(), { signal: controller.signal }).finally(() =>
        clearTimeout(timer),
      );

      if (res.ok) {
        const json = (await res.json()) as {
          meta?: { code?: number };
          response?: { value?: number };
        };
        const value = json.response?.value;
        if (typeof value === "number" && Number.isFinite(value)) {
          const rate = amount > 0 ? value / amount : 0;
          rateCache.set(cacheKey, { rate, expiresAt: Date.now() + CACHE_TTL_MS });
          return { value, rate, source: "live", from, to, amount };
        }
      } else {
        logger.warn("CurrencyBeacon convert HTTP error", { status: res.status, from, to });
      }
    } catch (err) {
      logger.warn("CurrencyBeacon convert failed", {
        from,
        to,
        err: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const fallback = fallbackConvert(from, to, amount);
  if (fallback) return fallback;

  throw new Error(`No FX rate available for ${from}→${to}`);
}

/** Convert to INR and return Razorpay paise (integer). */
export async function toInrPaise(
  from: string,
  amount: number,
): Promise<{ inr: number; paise: number; rate: number; source: "live" | "fallback" }> {
  const result = await convertCurrency({ from, to: "INR", amount });
  const inr = Math.round(result.value * 100) / 100;
  const paise = Math.max(100, Math.round(inr * 100)); // Razorpay min ~₹1
  return { inr, paise, rate: result.rate, source: result.source };
}
