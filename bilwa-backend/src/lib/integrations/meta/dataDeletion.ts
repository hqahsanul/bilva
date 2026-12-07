import type { Types } from "mongoose";
import {
  CreatorModel,
  InstagramConnectionModel,
  InstagramConversationModel,
  InstagramDmFollowupModel,
  InstagramProcessedEventModel,
  UserModel,
} from "../../models/index.js";

const META_ACCOUNT_PLATFORMS = new Set(["facebook", "instagram"]);

/** Remove Instagram automation data for a user (Meta data deletion / disconnect). */
export async function purgeInstagramUserData(userId: Types.ObjectId) {
  await Promise.all([
    InstagramConnectionModel.deleteMany({ userId }),
    InstagramConversationModel.deleteMany({ ownerUserId: userId }),
    InstagramDmFollowupModel.deleteMany({ ownerUserId: userId }),
    InstagramProcessedEventModel.deleteMany({ ownerUserId: userId }),
  ]);
}

/** Strip Facebook / Instagram OAuth tokens from a creator profile. */
async function revokeCreatorMetaAccounts(userId: Types.ObjectId) {
  const creator = await CreatorModel.findOne({ userId });
  if (!creator?.accounts?.length) return { revoked: 0 };

  let revoked = 0;
  for (const acc of creator.accounts) {
    if (!META_ACCOUNT_PLATFORMS.has(acc.platform)) continue;
    if (!acc.metaUserAccessToken && !acc.metaPageAccessToken) continue;
    revoked += 1;
    acc.metaUserAccessToken = undefined;
    acc.metaPageAccessToken = undefined;
    acc.metaPageId = undefined;
    acc.instagramBusinessAccountId = undefined;
    acc.tokenExpiresAt = undefined;
    acc.needsReconnect = true;
  }

  if (revoked > 0) {
    creator.markModified("accounts");
    await creator.save();
  }
  return { revoked };
}

async function clearMetaLoginLinkage(userId: Types.ObjectId, authProvider?: string | null) {
  const unset: Record<string, 1> = { metaUserId: 1, instagramUserId: 1 };
  const set: Record<string, string> = {};
  if (authProvider === "facebook" || authProvider === "instagram") {
    set.authProvider = "email";
  }
  await UserModel.updateOne(
    { _id: userId },
    Object.keys(set).length ? { $unset: unset, $set: set } : { $unset: unset },
  );
}

/**
 * Facebook / Instagram app deauthorize or data-deletion for a Meta user id.
 * `providerUserId` is Facebook `user_id` or Instagram user id from signed_request.
 */
export async function deauthorizeMetaUserByProviderId(providerUserId: string) {
  const user = await UserModel.findOne({
    $or: [{ metaUserId: providerUserId }, { instagramUserId: providerUserId }],
  }).lean();

  // Also catch store IG connections that store the IG business account id directly.
  const igConn = user
    ? null
    : await InstagramConnectionModel.findOne({
        $or: [{ instagramAccountId: providerUserId }, { facebookPageId: providerUserId }],
      }).lean();

  const targetUser =
    user ??
    (igConn ? await UserModel.findById(igConn.userId).lean() : null);

  if (!targetUser) {
    return { found: false as const, revokedAccounts: 0 };
  }

  const { revoked } = await revokeCreatorMetaAccounts(targetUser._id);
  await purgeInstagramUserData(targetUser._id);
  await clearMetaLoginLinkage(targetUser._id, targetUser.authProvider);

  return {
    found: true as const,
    userId: targetUser.pub_id,
    revokedAccounts: revoked,
  };
}

/** @deprecated Prefer deauthorizeMetaUserByProviderId (handles FB + IG). */
export async function purgeMetaUserByFacebookId(metaUserId: string) {
  return deauthorizeMetaUserByProviderId(metaUserId);
}
