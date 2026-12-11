import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { PlatformBlocklistModel } from "../models/platform-blocklist.model.js";
import { UserModel } from "../models/user.model.js";

export async function assertNotBlocklisted(userId: Types.ObjectId) {
  const user = await UserModel.findById(userId).select("email pub_id").lean();
  if (!user) return;

  const email = (user.email ?? "").toLowerCase();
  const domain = email.includes("@") ? email.split("@")[1]! : "";

  const or: Record<string, unknown>[] = [
    { kind: "user_id", value: user.pub_id, active: true },
    { kind: "user_id", value: String(userId), active: true },
  ];
  if (email) or.push({ kind: "email", value: email, active: true });
  if (domain) or.push({ kind: "email_domain", value: domain, active: true });

  const hit = await PlatformBlocklistModel.findOne({ $or: or }).lean();
  if (hit) {
    throw ApiError.forbidden("This account is restricted. Contact support if you believe this is an error.");
  }
}

export async function isEmailDomainBlocklisted(email: string) {
  const normalized = email.trim().toLowerCase();
  const domain = normalized.includes("@") ? normalized.split("@")[1]! : "";
  if (!domain) return false;
  const hit = await PlatformBlocklistModel.exists({
    active: true,
    $or: [
      { kind: "email", value: normalized },
      { kind: "email_domain", value: domain },
    ],
  });
  return Boolean(hit);
}
