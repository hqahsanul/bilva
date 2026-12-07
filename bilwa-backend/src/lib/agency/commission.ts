import type { Types } from "mongoose";
import { AgencyModel, type Agency } from "../models/agency.model.js";
import { BrandModel } from "../models/brand.model.js";

export type PayoutSplit = {
  grossUSD: number;
  platformFeeUSD: number;
  creatorNetUSD: number;
  commissionPercent: number;
  agencyId: string | null;
};

export function splitCampaignPayout(grossUSD: number, commissionPercent: number): Omit<PayoutSplit, "agencyId"> {
  const gross = Math.max(0, Math.round(grossUSD * 100) / 100);
  const pct = Math.min(100, Math.max(0, commissionPercent));
  const platformFeeUSD = Math.round(gross * (pct / 100) * 100) / 100;
  const creatorNetUSD = Math.round((gross - platformFeeUSD) * 100) / 100;
  return {
    grossUSD: gross,
    platformFeeUSD,
    creatorNetUSD,
    commissionPercent: pct,
  };
}

export async function resolveAgencyCommissionForBrand(brandId: Types.ObjectId): Promise<{
  agency: Agency | null;
  commissionPercent: number;
}> {
  const brand = await BrandModel.findById(brandId).lean();
  if (!brand?.agencyId) return { agency: null, commissionPercent: 0 };
  const agency = await AgencyModel.findById(brand.agencyId).lean();
  if (!agency || agency.status !== "active") return { agency: null, commissionPercent: 0 };
  return { agency, commissionPercent: agency.commissionPercent ?? 0 };
}
