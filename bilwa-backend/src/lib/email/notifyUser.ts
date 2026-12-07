import type { Types } from "mongoose";
import { env } from "../config/env.js";
import { publish } from "../queue/rabbitmq.js";
import { Topics } from "../queue/topics.js";

export type UserNotificationPayload = {
  userId: Types.ObjectId;
  type: string;
  title: string;
  body?: string;
  link?: string;
  meta?: Record<string, unknown>;
};

/** Absolute app URL for email CTAs (never relative — write-service defaults to localhost). */
export function absoluteAppUrl(link?: string | null): string | undefined {
  if (!link?.trim()) return undefined;
  const trimmed = link.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = env.APP_PUBLIC_URL.replace(/\/$/, "");
  return `${base}${trimmed.startsWith("/") ? trimmed : `/${trimmed}`}`;
}

/** Queue an in-app notification (write-service also sends the global Resend template email). */
export async function notifyUser(payload: UserNotificationPayload) {
  if (!payload.userId) return;
  await publish(Topics.NotificationCreate, {
    ...payload,
    link: absoluteAppUrl(payload.link) ?? payload.link,
  });
}
