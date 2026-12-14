export type SmallDenomWeight = "0.5 g" | "1 g" | "2 g" | "5 g" | "10 g" | "50 g" | "100 g";
export type SmallDenomMetal = "gold" | "silver";

// Left to right, matching the engraved weights in each photograph.
export const SMALL_DENOM_WEIGHTS: Record<SmallDenomMetal, readonly SmallDenomWeight[]> = {
  gold: ["0.5 g", "1 g", "2 g", "5 g"],
  silver: ["5 g", "10 g", "50 g", "100 g"],
};
export const SMALL_DENOM_METALS: readonly SmallDenomMetal[] = ["gold", "silver"];

export const SMALL_DENOM_DEFAULTS = {
  weight: "1 g" as SmallDenomWeight,
  metal: "gold" as SmallDenomMetal,
};

export const SMALL_DENOM_COPY = {
  eyebrow: "PRECIOUS STARTS HERE",
  headlineLines: ["Every beginning", "deserves something", "precious."] as const,
  body: "Start with thoughtfully sized coins — clear purity, clear weight, ready to gift or keep.",
  exploreLabel: "Explore by weight",
  viewPiecesLabel: "View pieces",
  backdropSrc: "/images/bilva/small-denominations-gold.png",
  backdropAlt:
    "Bilva gold bars on travertine steps with emerald silk drapery",
  mobileImageSrc: "/images/bilva/small-denominations-gold.png",
  mobileImageAlt: "Bilva gold bars on travertine steps",
  silverBackdropSrc: "/images/bilva/small-denominations-silver.png",
  silverBackdropAlt: "Bilva silver bars on green velvet steps",
  silverMobileImageSrc: "/images/bilva/small-denominations-silver.png",
  silverMobileImageAlt: "Bilva silver bars on green velvet steps",
} as const;

export function smallDenomPurity(metal: SmallDenomMetal): string {
  return metal === "gold" ? "24K (999)" : "Silver 999";
}

export function smallDenomCoinName(weight: SmallDenomWeight, metal: SmallDenomMetal): string {
  return `${weight} ${metal === "gold" ? "Gold coin" : "Silver coin"}`;
}

export function smallDenomCatalogHref(weight: SmallDenomWeight, metal: SmallDenomMetal): string {
  return `#catalog-${weight.replace(/\s+/g, "")}-${metal}`;
}
