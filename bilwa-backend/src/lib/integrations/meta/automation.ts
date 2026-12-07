import type { Types } from "mongoose";
import {
  IgAutoReplyRuleModel,
  InstagramConnectionModel,
  InstagramConversationModel,
  InstagramDmFollowupModel,
  InstagramProcessedEventModel,
  ContentCommentModel,
  ContentItemModel,
  StoreDmFunnelModel,
  StoreLeadModel,
} from "../../models/index.js";
import { logger } from "../../logger/index.js";
import {
  isMetaLive,
  sendInstagramDirectMessage,
  sendPrivateReplyToComment,
  sendPublicReplyToComment,
  type InstagramCommentEvent,
  type InstagramMessageEvent,
} from "./graph.js";

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;

export function matchKeyword(text: string, keyword: string, matchType: "contains" | "exact" = "contains") {
  const hay = text.toLowerCase();
  const needle = keyword.toLowerCase();
  return matchType === "exact" ? hay.trim() === needle : hay.includes(needle);
}

function buildReplyMessage(parts: string[]) {
  return parts.filter(Boolean).join("\n\n").slice(0, 1000);
}async function markProcessed(
  eventKey: string,
  ownerUserId: Types.ObjectId,
  kind: "comment" | "message",
  extra?: { text?: string; fromId?: string; fromUsername?: string; mediaId?: string; commentId?: string }
) {
  try {
    await InstagramProcessedEventModel.create({
      eventKey,
      ownerUserId,
      kind,
      ...extra,
    });
    return true;
  } catch {
    return false;
  }
}
export async function findConnectionByInstagramAccountId(instagramAccountId: string) {
  return InstagramConnectionModel.findOne({ instagramAccountId, active: true });
}

export async function upsertEnvConnectionForUser(userId: Types.ObjectId, storeId: Types.ObjectId) {
  const { env } = await import("../../config/env.js");
  if (!env.META_PAGE_ACCESS_TOKEN || !env.META_PAGE_ID || !env.META_INSTAGRAM_ACCOUNT_ID) return null;

  const payload = {
    userId,
    storeId,
    facebookPageId: env.META_PAGE_ID,
    instagramAccountId: env.META_INSTAGRAM_ACCOUNT_ID,
    instagramUsername: env.META_INSTAGRAM_USERNAME,
    pageAccessToken: env.META_PAGE_ACCESS_TOKEN,
    active: true,
    connectedVia: "env" as const,
    webhookSubscribed: true,
  };

  const byUser = await InstagramConnectionModel.findOne({ userId });
  if (byUser) {
    Object.assign(byUser, payload);
    await byUser.save();
    return byUser;
  }

  const byIg = await InstagramConnectionModel.findOne({ instagramAccountId: env.META_INSTAGRAM_ACCOUNT_ID });
  if (byIg) {
    Object.assign(byIg, payload);
    await byIg.save();
    return byIg;
  }

  return InstagramConnectionModel.create(payload);
}

export async function connectInstagramLoginForUser(opts: {
  userId: Types.ObjectId;
  storeId: Types.ObjectId;
  instagramAccountId: string;
  instagramUsername?: string;
  accessToken: string;
  tokenExpiresAt?: Date;
}) {
  const existing = await InstagramConnectionModel.findOne({ userId: opts.userId });
  const payload = {
    userId: opts.userId,
    storeId: opts.storeId,
    facebookPageId: opts.instagramAccountId,
    instagramAccountId: opts.instagramAccountId,
    instagramUsername: opts.instagramUsername,
    pageAccessToken: opts.accessToken,
    userAccessToken: opts.accessToken,
    tokenExpiresAt: opts.tokenExpiresAt,
    active: true,
    connectedVia: "oauth" as const,
    webhookSubscribed: true,
  };
  if (existing) {
    Object.assign(existing, payload);
    await existing.save();
    return existing;
  }
  return InstagramConnectionModel.create(payload);
}

export async function connectPageForUser(opts: {
  userId: Types.ObjectId;
  storeId: Types.ObjectId;
  page: { id: string; access_token: string; instagram_business_account: { id: string; username?: string } };
  userAccessToken?: string;
  tokenExpiresAt?: Date;
}) {
  const existing = await InstagramConnectionModel.findOne({ userId: opts.userId });
  const payload = {
    userId: opts.userId,
    storeId: opts.storeId,
    facebookPageId: opts.page.id,
    instagramAccountId: opts.page.instagram_business_account.id,
    instagramUsername: opts.page.instagram_business_account.username,
    pageAccessToken: opts.page.access_token,
    userAccessToken: opts.userAccessToken,
    tokenExpiresAt: opts.tokenExpiresAt,
    active: true,
    connectedVia: "oauth" as const,
    webhookSubscribed: true,
  };
  if (existing) {
    Object.assign(existing, payload);
    await existing.save();
    return existing;
  }
  return InstagramConnectionModel.create(payload);
}

export function serializeInstagramConnection(conn: {
  pub_id: string;
  instagramAccountId: string;
  instagramUsername?: string | null;
  facebookPageId: string;
  active: boolean;
  connectedVia: string;
  createdAt?: Date;
}) {
  return {
    id: conn.pub_id,
    instagramAccountId: conn.instagramAccountId,
    instagramUsername: conn.instagramUsername ?? undefined,
    facebookPageId: conn.facebookPageId,
    active: conn.active,
    connectedVia: conn.connectedVia,
    connectedAt: conn.createdAt?.toISOString(),
  };
}

export async function handleInstagramComment(event: InstagramCommentEvent) {
  if (!isMetaLive()) return;
  const connection = await findConnectionByInstagramAccountId(event.instagramAccountId);
  if (!connection) return;

  const eventKey = `comment:${event.commentId}`;
  let contentId: Types.ObjectId | null = null;
  if (event.mediaId) {
    const content = await ContentItemModel.findOneAndUpdate(
      { creatorId: connection.userId, platform: "instagram", platformContentId: event.mediaId },
      {
        creatorId: connection.userId,
        platform: "instagram",
        platformContentId: event.mediaId,
        publishedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    contentId = content?._id ?? null;
  }

  // Always persist the comment, including comments that do not match an auto-reply rule.
  // The platform comment ID makes webhook retries idempotent.
  await ContentCommentModel.updateOne(
    { creatorId: connection.userId, platform: "instagram", platformCommentId: event.commentId },
    {
      $set: {
        creatorId: connection.userId,
        platform: "instagram",
        platformCommentId: event.commentId,
        contentId,
        authorId: event.fromId ?? event.fromUsername ?? "",
        originalText: event.text,
        text: event.text,
        publishedAt: event.publishedAt ? new Date(event.publishedAt) : new Date(),
      },
    },
    { upsert: true },
  );

  const fresh = await markProcessed(eventKey, connection.userId, "comment", {
    text: event.text,
    fromId: event.fromId,
    fromUsername: event.fromUsername,
    mediaId: event.mediaId,
    commentId: event.commentId,
  });
  if (!fresh) return;

  const commentText = event.text;
  const funnels = await StoreDmFunnelModel.find({ userId: connection.userId, active: true }).lean();
  const funnel = funnels.find((f) => matchKeyword(commentText, f.keyword));

  if (funnel) {
    const parts = [funnel.entryMessage];
    if (funnel.linkUrl) parts.push(funnel.linkUrl);
    if (funnel.collectEmail) parts.push("Reply to this message with your email and we'll follow up.");
    const message = buildReplyMessage(parts);

    try {
      await sendPrivateReplyToComment(
        connection.instagramAccountId,
        event.commentId,
        message,
        connection.pageAccessToken,
        { useInstagramHost: connection.connectedVia === "oauth" },
      );
      if (funnel.commentReplyMessage?.trim()) {
        try {
          await sendPublicReplyToComment(
            event.commentId,
            funnel.commentReplyMessage.trim(),
            connection.pageAccessToken,
            { useInstagramHost: connection.connectedVia === "oauth" },
          );
        } catch (pubErr) {
          logger.error("Instagram funnel public reply failed", {
            funnelId: funnel._id,
            commentId: event.commentId,
            err: (pubErr as Error).message,
          });
        }
      }
      await StoreDmFunnelModel.updateOne(
        { _id: funnel._id },
        { $inc: { "stats.comments": 1, "stats.dmsSent": 1 } },
      );
      await InstagramProcessedEventModel.updateOne(
        { eventKey },
        { replyText: message, repliedAt: new Date() }
      );

      if (event.fromId) {
        await InstagramConversationModel.findOneAndUpdate(
          { ownerUserId: connection.userId, instagramUserId: event.fromId },
          {
            ownerUserId: connection.userId,
            storeId: funnel.storeId,
            funnelId: funnel._id,
            instagramUserId: event.fromId,
            commentId: event.commentId,
            awaitingEmail: Boolean(funnel.collectEmail),
            emailCollected: false,
            lastInboundAt: new Date(),
          },
          { upsert: true, new: true },
        );
      }

      if (funnel.followUpMessage?.trim() && event.fromId) {
        const sendAt = new Date(Date.now() + (funnel.followUpDelayHours ?? 24) * 3_600_000);
        await InstagramDmFollowupModel.create({
          ownerUserId: connection.userId,
          storeId: funnel.storeId,
          funnelId: funnel._id,
          instagramUserId: event.fromId,
          message: funnel.followUpMessage.trim(),
          sendAt,
          status: "pending",
        });
      }
    } catch (err) {
      logger.error("Instagram funnel private reply failed", {
        funnelId: funnel._id,
        commentId: event.commentId,
        err: (err as Error).message,
      });
    }
    return;
  }

  const rules = await IgAutoReplyRuleModel.find({ userId: connection.userId, active: true }).lean();
  const rule = rules.find((r) => matchKeyword(commentText, r.keyword, r.matchType as "contains" | "exact"));
  if (!rule) return;

  const message = buildReplyMessage([rule.responseMessage, rule.linkUrl ?? ""]);
  try {
    await sendPrivateReplyToComment(
      connection.instagramAccountId,
      event.commentId,
      message,
      connection.pageAccessToken,
      { useInstagramHost: connection.connectedVia === "oauth" },
    );
    if (rule.commentReplyMessage?.trim()) {
      try {
        await sendPublicReplyToComment(
          event.commentId,
          rule.commentReplyMessage.trim(),
          connection.pageAccessToken,
          { useInstagramHost: connection.connectedVia === "oauth" },
        );
      } catch (pubErr) {
        logger.error("Instagram rule public reply failed", {
          ruleId: rule._id,
          commentId: event.commentId,
          err: (pubErr as Error).message,
        });
      }
    }
    await IgAutoReplyRuleModel.updateOne({ _id: rule._id }, { $inc: { triggered: 1 } });
    await InstagramProcessedEventModel.updateOne(
      { eventKey },
      { replyText: message, repliedAt: new Date() }
    );
  } catch (err) {
    logger.error("Instagram rule private reply failed", {
      ruleId: rule._id,
      commentId: event.commentId,
      err: (err as Error).message,
    });
  }
}

export async function handleInstagramMessage(event: InstagramMessageEvent) {
  if (!isMetaLive()) return;
  const connection = await findConnectionByInstagramAccountId(event.instagramAccountId);
  if (!connection) return;

  const eventKey = `message:${event.senderId}:${event.timestamp}:${event.text.slice(0, 40)}`;
  const fresh = await markProcessed(eventKey, connection.userId, "message", {
    text: event.text,
    fromId: event.senderId,
  });
  if (!fresh) return;

  const conversation = await InstagramConversationModel.findOne({
    ownerUserId: connection.userId,
    instagramUserId: event.senderId,
    awaitingEmail: true,
    emailCollected: false,
  });
  if (!conversation) return;

  const match = event.text.match(EMAIL_RE);
  if (!match) return;

  const email = match[0].toLowerCase();
  try {
    await StoreLeadModel.findOneAndUpdate(
      { storeId: conversation.storeId, email },
      {
        storeId: conversation.storeId,
        ownerUserId: connection.userId,
        email,
        name: undefined,
        source: "ig_dm_funnel",
      },
      { upsert: true, new: true },
    );
    conversation.emailCollected = true;
    conversation.awaitingEmail = false;
    conversation.lastInboundAt = new Date();
    await conversation.save();

    if (conversation.funnelId) {
      await StoreDmFunnelModel.updateOne({ _id: conversation.funnelId }, { $inc: { "stats.emailsCollected": 1 } });
    }

    await sendInstagramDirectMessage(
      connection.instagramAccountId,
      event.senderId,
      "Thanks — we've got your email!",
      connection.pageAccessToken,
      { useInstagramHost: connection.connectedVia === "oauth" },
    );
  } catch (err) {
    logger.error("Instagram email capture failed", {
      conversationId: conversation._id,
      err: (err as Error).message,
    });
  }
}

export async function processInstagramFollowUps(limit = 50) {
  if (!isMetaLive()) return 0;
  const due = await InstagramDmFollowupModel.find({
    status: "pending",
    sendAt: { $lte: new Date() },
  })
    .sort({ sendAt: 1 })
    .limit(limit);

  let sent = 0;
  for (const row of due) {
    const connection = await InstagramConnectionModel.findOne({ userId: row.ownerUserId, active: true });
    if (!connection) {
      row.status = "cancelled";
      row.error = "Instagram disconnected";
      await row.save();
      continue;
    }
    try {
      await sendInstagramDirectMessage(
        connection.instagramAccountId,
        row.instagramUserId,
        row.message,
        connection.pageAccessToken,
        { useInstagramHost: connection.connectedVia === "oauth" },
      );
      row.status = "sent";
      row.sentAt = new Date();
      await row.save();
      await StoreDmFunnelModel.updateOne({ _id: row.funnelId }, { $inc: { "stats.followUpsSent": 1 } });
      sent++;
    } catch (err) {
      row.status = "failed";
      row.error = (err as Error).message.slice(0, 500);
      await row.save();
      logger.error("Instagram follow-up send failed", { followupId: row._id, err: row.error });
    }
  }
  return sent;
}
