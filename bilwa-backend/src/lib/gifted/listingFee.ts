export type GiftedListingFeeInput = {
  featured?: boolean;
  verifiedOnly?: boolean;
  premiumTier?: boolean;
  acceptanceCap?: number;
  expiresInDays?: number;
  reviewDueDays?: number;
};

export type GiftedListingFeeBreakdown = {
  baseUSD: number;
  featuredUSD: number;
  verifiedOnlyUSD: number;
  premiumTierUSD: number;
  extraSlotsUSD: number;
  extraSlotPacks: number;
  totalUSD: number;
};

const BASE_FEE_USD = 29;
const FEATURED_FEE_USD = 19;
const VERIFIED_ONLY_FEE_USD = 5;
const PREMIUM_TIER_FEE_USD = 9;
const EXTRA_SLOT_PACK_FEE_USD = 10;
const DEFAULT_ACCEPTANCE_CAP = 5;
const SLOTS_PER_PACK = 5;

export function computeGiftedListingFee(input: GiftedListingFeeInput): GiftedListingFeeBreakdown {
  const acceptanceCap = input.acceptanceCap ?? DEFAULT_ACCEPTANCE_CAP;
  const extraSlotPacks = Math.max(0, Math.ceil((acceptanceCap - DEFAULT_ACCEPTANCE_CAP) / SLOTS_PER_PACK));

  const featuredUSD = input.featured ? FEATURED_FEE_USD : 0;
  const verifiedOnlyUSD = input.verifiedOnly ? VERIFIED_ONLY_FEE_USD : 0;
  const premiumTierUSD = input.premiumTier ? PREMIUM_TIER_FEE_USD : 0;
  const extraSlotsUSD = extraSlotPacks * EXTRA_SLOT_PACK_FEE_USD;

  const totalUSD = BASE_FEE_USD + featuredUSD + verifiedOnlyUSD + premiumTierUSD + extraSlotsUSD;

  return {
    baseUSD: BASE_FEE_USD,
    featuredUSD,
    verifiedOnlyUSD,
    premiumTierUSD,
    extraSlotsUSD,
    extraSlotPacks,
    totalUSD,
  };
}
