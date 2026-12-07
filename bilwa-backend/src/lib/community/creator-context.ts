import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { CreatorModel } from "../models/creator.model.js";

export async function requireCreatorForUser(userId: Types.ObjectId) {
  const creator = await CreatorModel.findOne({ userId }).lean();
  if (!creator) throw ApiError.notFound("Creator profile not found");
  return creator;
}
