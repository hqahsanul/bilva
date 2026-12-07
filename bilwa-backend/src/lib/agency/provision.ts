import bcrypt from "bcryptjs";
import {
  AgencyModel,
  BrandModel,
  UserModel,
  WalletModel,
  type AgencyDoc,
} from "../models/index.js";
import { ApiError } from "../errors/index.js";
import { queueTemplatedEmail } from "../email/queueEmail.js";
import { emailBodyParagraph } from "../email/templateVariables.js";
import { env } from "../config/env.js";
import { publish } from "../queue/rabbitmq.js";
import { Topics } from "../queue/topics.js";

export async function provisionAgencyBrandAccount(params: {
  agency: AgencyDoc;
  password: string;
  name?: string;
}): Promise<{ userId: string; brandId: string }> {
  const { agency, password } = params;
  const email = agency.contactEmail;
  if (agency.userId) throw ApiError.conflict("Agency account already provisioned");

  const existing = await UserModel.findOne({ email }).lean();
  if (existing) throw ApiError.conflict("Email already registered");

  const displayName = params.name?.trim() || agency.contactName?.trim() || agency.name;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await UserModel.create({
    email,
    passwordHash,
    name: displayName,
    role: "brand",
    emailVerifiedAt: new Date(),
  });

  const brand = await BrandModel.create({
    userId: user._id,
    agencyId: agency._id,
    name: agency.name,
    contactEmail: email,
  });

  await WalletModel.create({ userId: user._id });

  agency.userId = user._id;
  agency.brandId = brand._id;
  agency.status = "active";
  agency.activatedAt = new Date();
  agency.inviteTokenHash = undefined;
  agency.inviteExpiresAt = undefined;
  await agency.save();

  await publish(Topics.AuditEvent, {
    action: "agency.activated",
    targetType: "agency",
    targetId: agency._id,
    meta: { userId: user._id, brandId: brand._id },
  });

  const appUrl = env.APP_PUBLIC_URL.replace(/\/$/, "");
  try {
    await queueTemplatedEmail({
      to: email,
      subject: "Welcome to Bilva",
      preheader: `Your agency account for ${agency.name} is ready.`,
      category: "Account",
      eyebrow: "Agency activated",
      headline: "Welcome to Bilva",
      bodyHtml: emailBodyParagraph(
        `Your agency account for ${agency.name} is active. Sign in to manage campaigns, creators, and your brand wallet.`,
      ),
      ctaUrl: `${appUrl}/auth`,
      ctaLabel: "Sign in",
      text: `Welcome to Bilva! Your agency account for ${agency.name} is ready.\n\nSign in: ${appUrl}/auth`,
    });
  } catch {
    /* best-effort */
  }

  return { userId: user.pub_id, brandId: brand.pub_id };
}
