import type { Types } from "mongoose";
import type { Brand } from "../models/brand.model.js";
import type { Creator } from "../models/creator.model.js";
import { CreatorAudienceInsightModel } from "../models/creator-audience-insight.model.js";

function topCountries(creator: Creator): string[] {
  const country = creator.country?.trim();
  const byPlatform = creator.accounts?.some((a) => a.platform === "instagram") ? ["Indonesia", "United States", "Philippines"] : [];
  return [country, ...byPlatform].filter(Boolean).slice(0, 3) as string[];
}

function categoryFit(tags: string[], niche?: string, category?: string): string[] {
  const text = [...tags, niche, category].filter(Boolean).join(" ").toLowerCase();
  if (/beauty|fashion|style|skin|makeup/.test(text)) return ["Beauty", "Fashion", "Skincare", "Accessories"];
  if (/fitness|health|sport/.test(text)) return ["Fitness", "Wellness", "Supplements", "Activewear"];
  if (/food|restaurant|menu/.test(text)) return ["Restaurants", "Packaged food", "Local delivery", "Kitchen tools"];
  if (/gaming|tech|software/.test(text)) return ["Gaming", "Apps", "Creator tools", "Consumer tech"];
  return ["Lifestyle", "Digital products", "Events", "Affiliate offers"];
}

export async function generateAudienceInsight(creator: Creator & { _id: Types.ObjectId }) {
  const followers = creator.stats?.totalAudience || creator.followers || 0;
  const er = creator.stats?.avgEngagement || creator.engagement || 0;
  const countries = topCountries(creator);
  const categories = categoryFit(creator.tags ?? [], creator.niche ?? undefined, creator.category ?? undefined);
  const ageRange = followers > 100_000 ? "18-34" : "18-24";
  const gender = /beauty|fashion|makeup|style/i.test([creator.category, creator.niche, ...(creator.tags ?? [])].join(" "))
    ? "Mostly women"
    : "Mixed audience";

  const summary = `${creator.name}'s audience appears ${gender.toLowerCase()}, strongest around ages ${ageRange}, with ${countries[0] ?? "their main market"} as the leading geography. Engagement is ${er >= 3 ? "strong" : er >= 1 ? "moderate" : "still developing"} for sponsorship testing.`;
  const sponsorshipAngles = [
    `Pitch ${categories[0]} brands with a ${followers ? `${Math.round(followers / 1000)}K` : "growing"} audience story.`,
    `Use short-form proof: average engagement ${er.toFixed(1)}% and top formats from connected channels.`,
    `Bundle a store link, lead capture, and one follow-up DM funnel for conversion tracking.`,
  ];
  const cautions = [
    countries.length === 0 ? "Connect social accounts or fill profile country for stronger geography signals." : "Audience geography is inferred until provider demographics are connected.",
    followers < 1000 ? "Small audience data can be noisy; use conversion tests before pricing large deals." : "Validate claims with campaign performance and affiliate clicks.",
  ];

  const doc = await CreatorAudienceInsightModel.create({
    userId: creator.userId,
    profileType: "creator",
    creatorId: creator._id,
    summary,
    demographics: { gender, ageRange, topCountries: countries },
    conversionCategories: categories,
    sponsorshipAngles,
    cautions,
    source: "heuristic",
  });
  return doc.toObject();
}

export async function generateBrandAudienceInsight(brand: Brand & { _id: Types.ObjectId }) {
  const countries = [brand.country?.trim()].filter(Boolean) as string[];
  const categories = categoryFit(brand.focusTags ?? [], brand.tagline ?? undefined);
  const network = brand.stats?.creatorNetwork ?? 0;
  const spend = brand.stats?.spendUSD ?? 0;

  const summary = `${brand.name}'s Bilva store footprint skews toward ${countries[0] ?? "your primary market"} with focus on ${categories.slice(0, 2).join(" and ")}. Tracked network size is ${network} and $${Math.round(spend)} in related spend signals.`;
  const sponsorshipAngles = [
    `Lead with ${categories[0]} offers that already match your focus tags.`,
    `Use your Bilva page as the conversion hub for social traffic.`,
    `Package product drops around ${categories[1] ?? categories[0]} with UTM tracking.`,
  ];
  const cautions = [
    countries.length === 0 ? "Add country on your profile for sharper geo recommendations." : "Geo signals use profile + store visitor data until ad-platform demographics sync.",
    network < 3 ? "Run a few small traffic tests before scaling paid promotion." : "Compare store heatmap locations with social audiences before large campaigns.",
  ];

  const doc = await CreatorAudienceInsightModel.create({
    userId: brand.userId,
    profileType: "brand",
    brandId: brand._id,
    summary,
    demographics: {
      gender: "Mixed audience",
      ageRange: "18-34",
      topCountries: countries.length ? countries : ["Unknown"],
    },
    conversionCategories: categories,
    sponsorshipAngles,
    cautions,
    source: "heuristic",
  });
  return doc.toObject();
}
