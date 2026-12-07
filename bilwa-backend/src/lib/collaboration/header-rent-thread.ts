import type { Types } from "mongoose";
import { ensureBrandCreatorThread } from "./partnership-thread.js";
import { HeaderRentContractModel } from "../models/header-rent-contract.model.js";
import { ThreadModel } from "../models/thread.model.js";

const MESSAGEABLE_STATUSES = new Set(["pending_creator", "active", "suspended"]);

/** Ensure a direct brand↔creator chat exists and is linked on the contract. */
export async function ensureHeaderRentContractThread(contract: {
  _id: Types.ObjectId;
  brandId: Types.ObjectId;
  creatorId: Types.ObjectId;
  status: string;
  threadId?: Types.ObjectId | null;
}): Promise<Types.ObjectId | undefined> {
  if (!MESSAGEABLE_STATUSES.has(contract.status)) {
    return contract.threadId ?? undefined;
  }

  if (contract.threadId) {
    const existing = await ThreadModel.findById(contract.threadId).select("_id").lean();
    if (existing) return contract.threadId;
  }

  const thread = await ensureBrandCreatorThread(contract.brandId, contract.creatorId);
  if (!thread) return undefined;

  const threadId = thread._id;
  if (!contract.threadId?.equals(threadId)) {
    await HeaderRentContractModel.updateOne({ _id: contract._id }, { $set: { threadId } });
  }
  return threadId;
}
