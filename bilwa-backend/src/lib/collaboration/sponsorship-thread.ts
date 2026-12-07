import type { Types } from "mongoose";
import { BrandModel } from "../models/brand.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { ThreadModel } from "../models/thread.model.js";

/** One inbox thread per sponsorship offer (not the shared brand↔creator direct chat). */
export async function ensureSponsorshipThread(opts: {
  requestId: Types.ObjectId;
  brandId: Types.ObjectId;
  creatorId: Types.ObjectId;
  title: string;
  amountUSD: number;
}) {
  const existing = await ThreadModel.findOne({
    kind: "sponsorship",
    sponsorshipRequestId: opts.requestId,
  }).lean();
  if (existing) return existing;

  const [brand, creator] = await Promise.all([
    BrandModel.findById(opts.brandId).lean(),
    CreatorModel.findById(opts.creatorId).lean(),
  ]);
  if (!brand || !creator) return null;

  return ThreadModel.create({
    kind: "sponsorship",
    sponsorshipRequestId: opts.requestId,
    brandId: opts.brandId,
    creatorId: opts.creatorId,
    participants: [
      { userId: brand.userId, role: "brand", name: brand.name, img: brand.logoUrl ?? "" },
      { userId: creator.userId, role: "creator", name: creator.name, handle: creator.handle, img: creator.img ?? "" },
    ],
    participantUserIds: [brand.userId, creator.userId],
    preview: `Sponsorship · $${opts.amountUSD.toLocaleString("en-US")} — ${opts.title}`,
    lastMessageAt: new Date(),
  });
}
