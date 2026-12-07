import { Types, type Model } from "mongoose";
import { ApiError } from "../errors/index.js";
import { UserModel } from "../models/user.model.js";
import { CreatorModel } from "../models/creator.model.js";

const CREATOR_PUB_ID = /^cre_[A-Za-z0-9]+$/;
const OBJECT_ID_HEX = /^[a-f0-9]{24}$/i;

export type PubIdDoc = { _id: Types.ObjectId; pub_id: string };

export async function resolveAuthUserId(pubId: string): Promise<Types.ObjectId> {
  const user = await UserModel.findOne({ pub_id: pubId }).select("_id").lean();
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

/** Resolve creator by public id (`cre_…`) or legacy Mongo ObjectId hex. */
export async function requireCreatorByRef(ref: string) {
  if (CREATOR_PUB_ID.test(ref)) {
    const creator = await CreatorModel.findOne({ pub_id: ref }).lean();
    if (!creator) throw ApiError.notFound("Creator not found");
    return creator;
  }
  if (OBJECT_ID_HEX.test(ref)) {
    const creator = await CreatorModel.findById(ref).lean();
    if (!creator) throw ApiError.notFound("Creator not found");
    return creator;
  }
  throw ApiError.badRequest("Invalid creator id");
}

/** API shape: expose public id as `id`, hide internal ObjectId unless needed. */
export function toApiId<T extends Record<string, unknown> & { pub_id: string; _id?: Types.ObjectId }>(
  doc: T,
): Omit<T, "_id" | "pub_id"> & { id: string } {
  const { _id, pub_id, ...rest } = doc;
  return { ...rest, id: pub_id } as Omit<T, "_id" | "pub_id"> & { id: string };
}
