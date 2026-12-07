import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { CreatorModel } from "../models/creator.model.js";

export type VerificationDecision = "approve" | "reject";

/** Platform badge: `verified` mirrors approved identity verification. */
export function applyVerificationDecision(
  creator: { verificationStatus?: string; verified?: boolean },
  decision: VerificationDecision,
) {
  if (decision === "approve") {
    creator.verificationStatus = "approved";
    creator.verified = true;
    return;
  }
  creator.verificationStatus = "rejected";
  creator.verified = false;
}

export async function requestCreatorVerification(userId: Types.ObjectId) {
  const creator = await CreatorModel.findOne({ userId });
  if (!creator) throw ApiError.notFound("Creator profile not found");
  if (creator.verificationStatus === "pending") {
    throw ApiError.businessRule("Verification request is already pending review");
  }
  if (creator.verificationStatus === "approved") {
    throw ApiError.businessRule("Creator is already verified");
  }
  creator.verificationStatus = "pending";
  creator.verificationRequestedAt = new Date();
  creator.verificationReviewedAt = undefined;
  creator.verificationReviewNote = undefined;
  await creator.save();
  return creator;
}
