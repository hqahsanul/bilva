import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { resolveAuthUserId } from "../db/lookup.js";
import { BrandModel } from "../models/brand.model.js";
import { CreatorModel } from "../models/creator.model.js";
import { EventTeamMemberModel } from "../models/event-team.model.js";

export type OwnerScope =
  | { kind: "brand"; brandId: string; brandOid: Types.ObjectId }
  | { kind: "creator"; creatorId: string; creatorOid: Types.ObjectId };

export async function resolveOwnerScope(user: { sub: string; role: string }): Promise<OwnerScope> {
  const authUserId = await resolveAuthUserId(user.sub);
  return resolveOwnerScopeForUser(authUserId, user.role);
}

export async function resolveOwnerScopeForUser(
  authUserId: Types.ObjectId,
  role: string,
): Promise<OwnerScope> {
  if (role === "brand") {
    const brand = await BrandModel.findOne({ userId: authUserId }).lean();
    if (!brand) throw ApiError.notFound("Brand profile not found");
    return { kind: "brand", brandId: brand.pub_id, brandOid: brand._id as Types.ObjectId };
  }
  if (role === "creator") {
    const creator = await CreatorModel.findOne({ userId: authUserId }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");
    return { kind: "creator", creatorId: creator.pub_id, creatorOid: creator._id as Types.ObjectId };
  }
  throw ApiError.forbidden();
}

export function ownsEvent(
  event: { ownerBrandId?: string | null; ownerCreatorId?: string | null },
  scope: OwnerScope,
): boolean {
  if (scope.kind === "brand") return event.ownerBrandId === scope.brandId;
  return event.ownerCreatorId === scope.creatorId;
}

export async function resolveEventAccess(
  event: { _id: Types.ObjectId; ownerBrandId?: string | null; ownerCreatorId?: string | null },
  user: { sub: string; role: string },
): Promise<{ canEdit: boolean; isScanner: boolean }> {
  try {
    const scope = await resolveOwnerScope(user);
    if (ownsEvent(event, scope)) return { canEdit: true, isScanner: true };
  } catch (err) {}

  const authUserId = await resolveAuthUserId(user.sub);
  const teamMember = await EventTeamMemberModel.findOne({ eventId: event._id, userId: authUserId }).lean();
  if (!teamMember) throw ApiError.notFound("Event not found");

  if (teamMember.role === "admin") return { canEdit: true, isScanner: true };
  if (teamMember.role === "scanner") return { canEdit: false, isScanner: true };
  
  return { canEdit: false, isScanner: false };
}

