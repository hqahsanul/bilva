import { env } from "../config/env.js";
import { LinkmePricingModel } from "../models/linkme-pricing.model.js";

const DEFAULT_SEED = {
  pub_id: "default" as const,
  trialDays: 7,
  defaultMonthlyUSD: 5,
  countryPrices: [
    {
      country: "India",
      countryCodes: ["IN", "IND"],
      monthlyUSD: 2,
      razorpayPlanId: "",
    },
  ],
};

/** Load platform Linkme pricing (seed defaults on first access). */
export async function getLinkmePricingConfig() {
  let doc = await LinkmePricingModel.findOne({ pub_id: "default" }).lean();
  if (!doc) {
    doc = (
      await LinkmePricingModel.create({
        ...DEFAULT_SEED,
        countryPrices: DEFAULT_SEED.countryPrices.map((row) => ({
          ...row,
          razorpayPlanId: "",
        })),
      })
    ).toObject();
  }
  return doc;
}

function normalizeCountryToken(raw?: string) {
  return raw?.trim().toLowerCase() ?? "";
}

/** Match owner country string or ISO code to a pricing row. */
export function matchCountryPrice(
  config: Awaited<ReturnType<typeof getLinkmePricingConfig>>,
  ownerCountry?: string,
) {
  const token = normalizeCountryToken(ownerCountry);
  if (!token) {
    return {
      countryLabel: "Default",
      monthlyUSD: config.defaultMonthlyUSD,
      razorpayPlanId: "default_plan",
    };
  }

  for (const row of config.countryPrices ?? []) {
    const names = [row.country, ...(row.countryCodes ?? [])].map(normalizeCountryToken);
    if (names.includes(token)) {
      return {
        countryLabel: row.country,
        monthlyUSD: row.monthlyUSD,
        razorpayPlanId: row.razorpayPlanId?.trim() || "default_plan",
      };
    }
  }

  return {
    countryLabel: ownerCountry ?? "Default",
    monthlyUSD: config.defaultMonthlyUSD,
    razorpayPlanId: "default_plan",
  };
}

export async function resolveLinkmePriceForOwner(ownerCountry?: string) {
  const config = await getLinkmePricingConfig();
  const matched = matchCountryPrice(config, ownerCountry);
  return { config, ...matched };
}
