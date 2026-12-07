import type { Types } from "mongoose";
import { BrandModel } from "../models/brand.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { ThreadModel } from "../models/thread.model.js";

export async function ensureBrandCreatorThread(brandId: Types.ObjectId, creatorId: Types.ObjectId) {
  const existing = await ThreadModel.findOne({ kind: "direct", brandId, creatorId });
  if (existing) return existing;

  const [brand, creator] = await Promise.all([
    BrandModel.findById(brandId).lean(),
    CreatorModel.findById(creatorId).lean(),
  ]);
  if (!brand || !creator) return null;

  return ThreadModel.create({
    kind: "direct",
    brandId,
    creatorId,
    participants: [
      { userId: brand.userId, role: "brand", name: brand.name, img: brand.logoUrl ?? "" },
      { userId: creator.userId, role: "creator", name: creator.name, handle: creator.handle, img: creator.img ?? "" },
    ],
    participantUserIds: [brand.userId, creator.userId],
    preview: `Direct · ${brand.name} × ${creator.name}`,
    lastMessageAt: new Date(),
  });
}
