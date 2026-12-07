import type { Types } from "mongoose";
import { CreatorModel } from "../models/creator.model.js";
import { ApiError } from "../errors/index.js";

export type ConnectedInstagramAccount = {
  handle?: string;
  instagramBusinessAccountId?: string;
  metaUserAccessToken?: string;
  metaPageAccessToken?: string;
  needsReconnect?: boolean;
  tokenExpiresAt?: Date;
};

/**
 * Connected Instagram for Creator CRM = OAuth account with a live token
 * and not marked needsReconnect.
 */
export async function getConnectedInstagramAccount(
  userId: Types.ObjectId | string,
): Promise<ConnectedInstagramAccount | null> {
  const creator = await CreatorModel.findOne({ userId }).lean();
  const account = (creator?.accounts ?? []).find(
    (a) =>
      a.platform === "instagram" &&
      Boolean(a.metaUserAccessToken) &&
      !a.needsReconnect,
  );
  if (!account) return null;
  return {
    handle: account.handle ?? undefined,
    instagramBusinessAccountId: account.instagramBusinessAccountId ?? undefined,
    metaUserAccessToken: account.metaUserAccessToken ?? undefined,
    metaPageAccessToken: account.metaPageAccessToken ?? undefined,
    needsReconnect: account.needsReconnect,
    tokenExpiresAt: account.tokenExpiresAt ?? undefined,
  };
}

export async function hasConnectedInstagram(userId: Types.ObjectId | string) {
  return Boolean(await getConnectedInstagramAccount(userId));
}

/** Throw when Instagram-platform CRM actions are requested without a live connect. */
export async function requireConnectedInstagram(userId: Types.ObjectId | string) {
  const account = await getConnectedInstagramAccount(userId);
  if (!account) {
    throw ApiError.businessRule(
      "Connect Instagram on Manage accounts to use Instagram data in Creator CRM.",
    );
  }
  return account;
}

/**
 * Mongo filter fragment: exclude Instagram rows when the creator has not connected IG.
 * YouTube / Reddit / CSV / TikTok stay available.
 */
export async function platformScopeFilter(userId: Types.ObjectId | string): Promise<Record<string, unknown>> {
  if (await hasConnectedInstagram(userId)) return {};
  return { platform: { $ne: "instagram" } };
}

export function stripInstagramPlatforms<T extends string>(
  platforms: T[] | undefined,
  igConnected: boolean,
): T[] | undefined {
  if (!platforms?.length) {
    return igConnected ? platforms : (["youtube", "tiktok"] as T[]);
  }
  if (igConnected) return platforms;
  return platforms.filter((p) => p !== "instagram");
}
