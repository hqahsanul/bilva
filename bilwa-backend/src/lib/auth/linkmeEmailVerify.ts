import crypto from "crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { ApiError } from "../errors/index.js";
import { EmailVerificationModel } from "../models/email-verification.model.js";
import { UserModel } from "../models/user.model.js";
import { WalletModel } from "../models/wallet.model.js";
import { queueTemplatedEmail } from "../email/queueEmail.js";
import { emailBodyParagraph } from "../email/templateVariables.js";
import { isEmailDomainBlocklisted } from "../trust/blocklist.js";
import type { AppRole } from "./jwt.js";

const CODE_TTL_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

function generateCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export async function startLinkmeEmailVerification(opts: {
  email: string;
  storeSlug?: string;
}): Promise<{ devCode?: string }> {
  const email = opts.email.trim().toLowerCase();
  if (await isEmailDomainBlocklisted(email)) {
    throw ApiError.forbidden("This email domain is not allowed.");
  }

  const code = generateCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);

  await EmailVerificationModel.findOneAndUpdate(
    { email, purpose: "linkme_login" },
    {
      $set: {
        codeHash: hashCode(code),
        storeSlug: opts.storeSlug?.toLowerCase(),
        attempts: 0,
        expiresAt,
      },
    },
    { upsert: true },
  );

  const text = `Your Bilva sign-in code is ${code}. It expires in 15 minutes.`;
  console.info(`[Bilva] sign-in OTP for ${email}: ${code}`);

  if (env.SEND_OTP_EMAIL) {
    try {
      await queueTemplatedEmail({
        to: email,
        subject: "Your Bilva sign-in code",
        preheader: text,
        category: "Account",
        eyebrow: "Shopper sign-in",
        headline: "Verify your email",
        bodyHtml: emailBodyParagraph("Enter this code to sign in and continue shopping on Bilva."),
        code,
        footerNote: "If you didn't request this, you can ignore this email.",
        text,
      });
    } catch {
      /* best-effort — dev may run without queue */
    }
  } else {
    console.info(`[Bilva] SEND_OTP_EMAIL=false — skipped email to ${email}`);
  }

  if (!env.SEND_OTP_EMAIL || env.NODE_ENV === "development") {
    return { devCode: code };
  }
  return {};
}

export async function verifyLinkmeEmailCode(opts: {
  email: string;
  code: string;
  storeSlug?: string;
}): Promise<{ pub_id: string; role: AppRole; name: string; email: string }> {
  const email = opts.email.trim().toLowerCase();
  const code = opts.code.trim();

  const row = await EmailVerificationModel.findOne({ email, purpose: "linkme_login" });
  if (!row || row.expiresAt < new Date()) {
    throw ApiError.unauthorized("Code expired or not found. Request a new one.");
  }
  if ((row.attempts ?? 0) >= MAX_ATTEMPTS) {
    throw ApiError.forbidden("Too many attempts. Request a new code.");
  }
  if (hashCode(code) !== row.codeHash) {
    await EmailVerificationModel.updateOne({ _id: row._id }, { $inc: { attempts: 1 } });
    throw ApiError.unauthorized("Invalid code.");
  }

  await EmailVerificationModel.deleteOne({ _id: row._id });

  let user = await UserModel.findOne({ email });
  if (!user) {
    const name = email.split("@")[0] ?? "Shopper";
    user = await UserModel.create({
      email,
      name,
      role: "shopper",
      origin: "linkme",
      emailVerifiedAt: new Date(),
    });
    await WalletModel.create({ userId: user._id });
  } else {
    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: {
          emailVerifiedAt: new Date(),
          lastLoginAt: new Date(),
        },
      },
    );
    user = await UserModel.findById(user._id);
    if (!user) throw ApiError.internal("Could not load user");
  }

  return {
    pub_id: user.pub_id,
    role: user.role as AppRole,
    name: user.name,
    email: user.email,
  };
}

/** Unusable password hash for shoppers created without a password. */
export async function randomPasswordHash(): Promise<string> {
  return bcrypt.hash(crypto.randomBytes(32).toString("hex"), 12);
}
