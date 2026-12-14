import { Types, type Model } from "mongoose";
import { ApiError } from "../errors/index.js";
import { UserModel } from "../models/user.model.js";

export type PubIdDoc = { _id: Types.ObjectId; pub_id: string };

export async function resolveAuthUserId(pubId: string, role?: string): Promise<Types.ObjectId> {
  const user = await UserModel.findOne({ pub_id: pubId, ...(role ? { role } : {}) })
    .select("_id")
    .lean();
  if (!user) throw ApiError.unauthorized("Session user not found");
  return user._id as Types.ObjectId;
}

export async function findByPubId<T extends PubIdDoc>(
  model: Model<T>,
  pubId: string,
  extraFilter: Record<string, unknown> = {},
) {
  return model.findOne({ pub_id: pubId, ...extraFilter });
}

export async function requireByPubId<T extends PubIdDoc>(
  model: Model<T>,
  pubId: string,
  extraFilter: Record<string, unknown> = {},
) {
  const doc = await findByPubId(model, pubId, extraFilter);
  if (!doc) throw ApiError.notFound("Resource not found");
  return doc;
}

/** API shape: expose public id as `id`, hide internal ObjectId unless needed. */
export function toApiId<T extends Record<string, unknown> & { pub_id: string; _id?: Types.ObjectId }>(
  doc: T,
): Omit<T, "_id" | "pub_id"> & { id: string } {
  const { _id, pub_id, ...rest } = doc;
  return { ...rest, id: pub_id } as Omit<T, "_id" | "pub_id"> & { id: string };
}
