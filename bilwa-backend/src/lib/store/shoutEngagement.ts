import { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import type { StorePage } from "../models/store-page.model.js";
import { StoreShoutCommentModel } from "../models/store-shout-comment.model.js";
import { StoreShoutLikeModel } from "../models/store-shout-like.model.js";
import { StorePageModel } from "../models/store-page.model.js";
import { serializeMediaFields } from "../storage/mediaKey.js";
import { serializeMediaValue } from "../storage/mediaKey.js";

type ShoutLink = {
  id: string;
  icon?: string;
  coverImageUrl?: string;
  shoutMediaUrls?: string[];
  postedAt?: Date;
  shoutViews?: number;
  shoutLikes?: number;
  shoutShares?: number;
  shoutReshares?: number;
  shoutCommentCount?: number;
  url?: string;
  label?: string;
};

export function isShoutLocked(url?: string) {
  return url === "locked" || url === "#locked" || (url?.startsWith("locked:") ?? false);
}

export function getShoutMediaUrls(link: Pick<ShoutLink, "coverImageUrl" | "shoutMediaUrls">): string[] {
  const urls: string[] = [];
  const add = (u?: string) => {
    if (u && !urls.includes(u)) urls.push(u);
  };
  add(link.coverImageUrl);
  for (const u of link.shoutMediaUrls ?? []) add(u);
  return urls;
}

export function enrichShoutLink(link: Record<string, unknown>): Record<string, unknown> {
  if (link.icon !== "shout") return link;
  const mediaUrls = getShoutMediaUrls(link as ShoutLink).map((u) => serializeMediaValue(u) ?? u);
  return {
    ...link,
    shoutMediaUrls: mediaUrls,
    postedAt: link.postedAt ?? link.startsAt,
    shoutStats: {
      views: link.shoutViews ?? 0,
      likes: link.shoutLikes ?? 0,
      comments: link.shoutCommentCount ?? 0,
      shares: link.shoutShares ?? 0,
      reshares: link.shoutReshares ?? 0,
    },
  };
}

export function mergeShoutLinkOnSave(
  incoming: Record<string, unknown>,
  prev?: Record<string, unknown>,
): Record<string, unknown> {
  const isShout = incoming.icon === "shout" || prev?.icon === "shout";
  if (!isShout) return incoming;

  const postedAt = incoming.postedAt
    ? new Date(String(incoming.postedAt))
    : prev?.postedAt
      ? new Date(String(prev.postedAt))
      : incoming.icon === "shout"
        ? new Date()
        : undefined;

  return {
    ...incoming,
    postedAt,
    shoutViews: (prev?.shoutViews as number | undefined) ?? 0,
    shoutLikes: (prev?.shoutLikes as number | undefined) ?? 0,
    shoutShares: (prev?.shoutShares as number | undefined) ?? 0,
    shoutReshares: (prev?.shoutReshares as number | undefined) ?? 0,
    shoutCommentCount: (prev?.shoutCommentCount as number | undefined) ?? 0,
  };
}

export async function resolveStoreShout(store: StorePage, linkId: string) {
  const link = (store.links ?? []).find((l) => l.id === linkId && l.icon === "shout");
  if (!link) throw ApiError.notFound("Shout not found");
  return link;
}

export async function recordShoutView(storeId: Types.ObjectId, linkId: string) {
  const updated = await StorePageModel.findOneAndUpdate(
    { _id: storeId, "links.id": linkId, "links.icon": "shout" },
    { $inc: { "links.$.shoutViews": 1 } },
    { new: true },
  ).lean();
  const link = updated?.links?.find((l) => l.id === linkId);
  return link?.shoutViews ?? 0;
}

export async function toggleShoutLike(storeId: Types.ObjectId, linkId: string, visitorId: string) {
  const existing = await StoreShoutLikeModel.findOne({ storeId, linkId, visitorId }).lean();
  if (existing) {
    await StoreShoutLikeModel.deleteOne({ _id: existing._id });
    const updated = await StorePageModel.findOneAndUpdate(
      { _id: storeId, "links.id": linkId, "links.icon": "shout", "links.shoutLikes": { $gt: 0 } },
      { $inc: { "links.$.shoutLikes": -1 } },
      { new: true },
    ).lean();
    const link = updated?.links?.find((l) => l.id === linkId);
    return { liked: false, likes: link?.shoutLikes ?? 0 };
  }

  await StoreShoutLikeModel.create({ storeId, linkId, visitorId });
  const updated = await StorePageModel.findOneAndUpdate(
    { _id: storeId, "links.id": linkId, "links.icon": "shout" },
    { $inc: { "links.$.shoutLikes": 1 } },
    { new: true },
  ).lean();
  const link = updated?.links?.find((l) => l.id === linkId);
  return { liked: true, likes: link?.shoutLikes ?? 0 };
}

export async function recordShoutShare(storeId: Types.ObjectId, linkId: string) {
  const updated = await StorePageModel.findOneAndUpdate(
    { _id: storeId, "links.id": linkId, "links.icon": "shout" },
    { $inc: { "links.$.shoutShares": 1 } },
    { new: true },
  ).lean();
  const link = updated?.links?.find((l) => l.id === linkId);
  return link?.shoutShares ?? 0;
}

export async function recordShoutReshare(storeId: Types.ObjectId, linkId: string) {
  const updated = await StorePageModel.findOneAndUpdate(
    { _id: storeId, "links.id": linkId, "links.icon": "shout" },
    { $inc: { "links.$.shoutReshares": 1 } },
    { new: true },
  ).lean();
  const link = updated?.links?.find((l) => l.id === linkId);
  return link?.shoutReshares ?? 0;
}

export async function listShoutComments(storeId: Types.ObjectId, linkId: string, limit = 50) {
  const rows = await StoreShoutCommentModel.find({ storeId, linkId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return rows.map((c) => ({
    id: c.pub_id,
    authorName: c.authorName || "Guest",
    text: c.text,
    createdAt: c.createdAt?.toISOString?.() ?? new Date().toISOString(),
  }));
}

export async function addShoutComment(
  storeId: Types.ObjectId,
  linkId: string,
  body: { text: string; authorName?: string; visitorId?: string },
) {
  const doc = await StoreShoutCommentModel.create({
    storeId,
    linkId,
    text: body.text.trim(),
    authorName: body.authorName?.trim() || undefined,
    visitorId: body.visitorId?.trim() || undefined,
  });
  await StorePageModel.updateOne(
    { _id: storeId, "links.id": linkId, "links.icon": "shout" },
    { $inc: { "links.$.shoutCommentCount": 1 } },
  );
  const store = await StorePageModel.findById(storeId).lean();
  const link = store?.links?.find((l) => l.id === linkId);
  return {
    comment: {
      id: doc.pub_id,
      authorName: doc.authorName || "Guest",
      text: doc.text,
      createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    },
    commentCount: link?.shoutCommentCount ?? 0,
  };
}

export async function getShoutLikeStates(storeId: Types.ObjectId, linkIds: string[], visitorId: string) {
  if (!linkIds.length) return {};
  const likes = await StoreShoutLikeModel.find({ storeId, linkId: { $in: linkIds }, visitorId }).lean();
  const map: Record<string, boolean> = {};
  for (const id of linkIds) map[id] = false;
  for (const l of likes) map[l.linkId] = true;
  return map;
}
