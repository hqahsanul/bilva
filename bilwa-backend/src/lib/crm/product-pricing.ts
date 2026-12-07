export type ProductPricingInput = {
  metalWeightG: number;
  metalRatePerGram: number;
  convenienceFee?: number;
  packagingFee?: number;
  insuranceCost?: number;
  insuranceCoveredByBilwa?: boolean;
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
  const insuranceCoveredByBilwa = input.insuranceCoveredByBilwa ?? true;
  const discountPercent = input.discountPercent ?? 0;

  const baseMetalValue = roundMoney(input.metalWeightG * input.metalRatePerGram);
  const insuranceInMrp = insuranceCoveredByBilwa ? 0 : insuranceCost;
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
