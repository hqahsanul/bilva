export type ProductPricingInput = {
  metalWeightG: number;
  metalRatePerGram: number;
  convenienceFee?: number;
  packagingFee?: number;
  insuranceCost?: number;
  insuranceCoveredByBilva?: boolean;
  shippingFee?: number;
  discountPercent?: number;
  gstPercent?: number;
};

export type ProductPricingBreakdown = {
  baseMetalValue: number;
  convenienceFee: number;
  packagingFee: number;
  insuranceInMrp: number;
  shippingFee: number;
  feesInMrp: number;
  taxableSubtotal: number;
  gst: number;
  gstPercent: number;
  mrp: number;
  discountPercent: number;
  discountAmount: number;
  sellingPrice: number;
};

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeProductPricing(input: ProductPricingInput): ProductPricingBreakdown {
  const gstPercent = input.gstPercent ?? 3;
  const convenienceFee = input.convenienceFee ?? 0;
  const packagingFee = input.packagingFee ?? 0;
  const insuranceCost = input.insuranceCost ?? 0;
  const shippingFee = input.shippingFee ?? 0;
  const insuranceCoveredByBilva = input.insuranceCoveredByBilva ?? true;
  const discountPercent = input.discountPercent ?? 0;

  const baseMetalValue = roundMoney(input.metalWeightG * input.metalRatePerGram);
  const insuranceInMrp = insuranceCoveredByBilva ? 0 : insuranceCost;
  const feesInMrp = roundMoney(convenienceFee + packagingFee + insuranceInMrp + shippingFee);
  const taxableSubtotal = roundMoney(baseMetalValue + feesInMrp);
  const gst = roundMoney(taxableSubtotal * (gstPercent / 100));
  const mrp = roundMoney(taxableSubtotal + gst);
  const discountAmount = roundMoney(mrp * (discountPercent / 100));
  const sellingPrice = roundMoney(mrp - discountAmount);

  return {
    baseMetalValue,
    convenienceFee,
    packagingFee,
    insuranceInMrp,
    shippingFee,
    feesInMrp,
    taxableSubtotal,
    gst,
    gstPercent,
    mrp,
    discountPercent,
    discountAmount,
    sellingPrice,
  };
}
type ProductTerms = {
  price: number;
  priceType?: string | null;
  metal?: string | null;
  purity?: string | null;
  metalWeightG?: number | null;
  metalRatePerGram?: number | null;
  saleEnabled?: boolean | null;
  saleMode?: string | null;
  saleStarts?: Date | null;
  saleEnds?: Date | null;
  discountPercent?: number | null;
  gstPercent?: number | null;
  convenienceFee?: number | null;
  packagingFee?: number | null;
  shippingFee?: number | null;
  insuranceCoveredByBilva?: boolean | null;
  insuranceCost?: number | null;
};
export type Rate = { metal: string; purity: string; ratePerGram: number; currency?: string };

export function activeDiscount(p: ProductTerms, now = Date.now()) {
  if (!p.saleEnabled) return 0;
  if (p.saleMode !== "immediate" && ((p.saleStarts && +p.saleStarts > now) || (p.saleEnds && +p.saleEnds <= now)))
    return 0;
  return p.discountPercent ?? 0;
}
function grade(value: string) {
  return value
    .toUpperCase()
    .replace(/\s/g, "")
    .replace(/^(24K|22K|18K)\(\d+\)$/, "$1");
}
export function quoteProduct(p: ProductTerms, rates: Rate[]) {
  if (p.priceType !== "Live-rate") return { price: roundMoney(p.price), ratePerGram: null };
  const rate = rates.find(
    (r) => r.metal === p.metal && grade(r.purity) === grade(p.purity || "") && (r.currency || "INR") === "INR",
  );
  if (!rate || !(rate.ratePerGram > 0) || !p.metalWeightG) return null;
  const pricing = computeProductPricing({
    metalWeightG: p.metalWeightG,
    metalRatePerGram: rate.ratePerGram,
    convenienceFee: p.convenienceFee ?? 0,
    packagingFee: p.packagingFee ?? 0,
    shippingFee: p.shippingFee ?? 0,
    insuranceCost: p.insuranceCost ?? 0,
    insuranceCoveredByBilva: p.insuranceCoveredByBilva ?? true,
    gstPercent: p.gstPercent ?? 3,
    discountPercent: activeDiscount(p),
  });
  return { price: pricing.sellingPrice, ratePerGram: rate.ratePerGram };
}
