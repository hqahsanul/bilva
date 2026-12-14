import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

export type ProviderMetalRate = {
  metal: "Gold" | "Silver";
  purity: string;
  ratePerGram: number;
  currency: string;
};

type ProviderResponse = {
  rates?: Array<{
    metal?: string;
    purity?: string;
    ratePerGram?: number;
    currency?: string;
  }>;
};

const DUMMY_BASE: ProviderMetalRate[] = [
  { metal: "Gold", purity: "24K (999)", ratePerGram: 12234, currency: "INR" },
  { metal: "Gold", purity: "22K (916)", ratePerGram: 11215, currency: "INR" },
  { metal: "Gold", purity: "18K (750)", ratePerGram: 9175.5, currency: "INR" },
  { metal: "Silver", purity: "925", ratePerGram: 114.3, currency: "INR" },
  { metal: "Silver", purity: "999", ratePerGram: 123.4, currency: "INR" },
];

function normalizeMetal(raw: string): "Gold" | "Silver" | null {
  const value = raw.trim().toLowerCase();
  if (value === "gold") return "Gold";
  if (value === "silver") return "Silver";
  return null;
}

function parseProviderRates(body: ProviderResponse): ProviderMetalRate[] {
  const rows = Array.isArray(body.rates) ? body.rates : [];
  const parsed: ProviderMetalRate[] = [];
  for (const row of rows) {
    const metal = typeof row.metal === "string" ? normalizeMetal(row.metal) : null;
    const purity = typeof row.purity === "string" ? row.purity.trim() : "";
    const ratePerGram = typeof row.ratePerGram === "number" ? row.ratePerGram : Number.NaN;
    if (!metal || !purity || !Number.isFinite(ratePerGram) || ratePerGram <= 0) continue;
    parsed.push({
      metal,
      purity,
      ratePerGram,
      currency: typeof row.currency === "string" && row.currency.trim() ? row.currency.trim() : "INR",
    });
  }
  return parsed;
}

/** Stable dummy feed until METAL_RATE_PROVIDER_URL points at a real API. */
export function fetchDummyMetalRates(): ProviderMetalRate[] {
  // Deterministic simulated quotes, shared across processes for four hours.
  const bucket = Math.floor(Date.now() / (4 * 60 * 60 * 1000));
  const goldDrift = (bucket % 7) - 3;
  const silverDrift = ((bucket % 5) - 2) * 0.1;
  return DUMMY_BASE.map((rate) => ({
    ...rate,
    ratePerGram:
      rate.metal === "Gold"
        ? Math.round(rate.ratePerGram + goldDrift)
        : Math.round((rate.ratePerGram + silverDrift) * 10) / 10,
  }));
}

export async function fetchProviderMetalRates(): Promise<{
  rates: ProviderMetalRate[];
  source: "provider" | "dummy";
}> {
  const url = env.METAL_RATE_PROVIDER_URL;
  if (!url) {
    return { rates: fetchDummyMetalRates(), source: "dummy" };
  }

  const response = await fetch(url, {
    method: "GET",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    throw new Error(`metal rate provider returned ${response.status}`);
  }
  const body = (await response.json()) as ProviderResponse;
  const rates = parseProviderRates(body);
  if (!rates.length) {
    throw new Error("metal rate provider returned no usable rates");
  }
  logger.info("metal rates fetched from provider", { url, count: rates.length });
  return { rates, source: "provider" };
}
