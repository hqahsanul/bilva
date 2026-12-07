import type { Types } from "mongoose";
import { BrandModel, ClipInvitationModel, CreatorModel } from "../models/index.js";
import { ApiError } from "../errors/index.js";

export type ClipHostContext =
  | { hostType: "brand"; hostUserId: Types.ObjectId; brandId: Types.ObjectId; creatorId?: undefined }
  | { hostType: "creator"; hostUserId: Types.ObjectId; creatorId: Types.ObjectId; brandId?: undefined };

export async function resolveClipHost(
  authUserId: Types.ObjectId,
  role: string,
): Promise<ClipHostContext | null> {
  if (role === "brand") {
    const brand = await BrandModel.findOne({ userId: authUserId }).lean();
    if (!brand) return null;
    return { hostType: "brand", hostUserId: authUserId, brandId: brand._id };
  }
  if (role === "creator") {
    const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
    if (!creator) return null;
    return { hostType: "creator", hostUserId: authUserId, creatorId: creator._id };
  }
  return null;
}

export async function assertClipHost(authUserId: Types.ObjectId, role: string): Promise<ClipHostContext> {
  const host = await resolveClipHost(authUserId, role);
  if (!host) throw ApiError.forbidden("Only brands and creators can host clip campaigns");
  return host;
}

export async function getCreatorForUser(authUserId: Types.ObjectId) {
  const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
  if (!creator) throw ApiError.notFound("Creator profile not found");
  return creator;
}

export async function getCreatorInviteStatus(
  campaignId: Types.ObjectId,
  creatorId: Types.ObjectId,
): Promise<"invited" | "accepted" | "declined" | null> {
  const invite = await ClipInvitationModel.findOne({ campaignId, creatorId }).lean();
  return invite?.status ?? null;
}

/** Invite-only: must have accepted. Open: any non-host creator. */
export async function assertCreatorCanSubmit(
  campaign: {
    _id: Types.ObjectId;
    accessMode?: string;
    invitedCreatorIds?: Types.ObjectId[];
    hostUserId: Types.ObjectId;
  },
  creator: { _id: Types.ObjectId },
  submitterUserId: Types.ObjectId,
) {
  if (campaign.hostUserId.equals(submitterUserId)) {
    throw ApiError.businessRule("You cannot submit clips to your own campaign");
  }
  if (campaign.accessMode !== "invited") return;

  const status = await getCreatorInviteStatus(campaign._id, creator._id);
  if (status === "accepted") return;
  if (status === "invited") {
    throw ApiError.forbidden("Accept the clip invitation before submitting");
  }
  if (status === "declined") {
    throw ApiError.forbidden("You declined this clip invitation");
  }

  const invited = campaign.invitedCreatorIds ?? [];
  if (invited.some((id) => id.equals(creator._id))) {
    throw ApiError.forbidden("Accept the clip invitation before submitting");
  }
  throw ApiError.forbidden("This campaign is invite-only — the host must invite you as a clipper");
}

export function liveCampaignFilterForCreator(creatorId: Types.ObjectId) {
  return {
    status: "live",
    creatorId: { $ne: creatorId },
    $or: [
      { accessMode: { $ne: "invited" } },
      { accessMode: "invited", invitedCreatorIds: creatorId },
    ],
  };
}
