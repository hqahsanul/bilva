import crypto from "crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { ApiError } from "../errors/index.js";
import { EmailVerificationModel } from "../models/email-verification.model.js";
import { UserModel } from "../models/user.model.js";
import { queueTemplatedEmail } from "../email/queueEmail.js";
import { emailBodyParagraph } from "../email/templateVariables.js";
import { isEmailDomainBlocklisted } from "../trust/blocklist.js";

const CODE_TTL_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export type PlatformEmailPurpose = "signup_verify" | "password_reset" | "admin_login" | "shopper_login";

function hashCode(code: string): string {
  return crypto.createHmac("sha256", env.JWT_ACCESS_SECRET).update(code).digest("hex");
}

function generateCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

/** Fixed code for customer and admin sign-in while real delivery is off. */
function staticSignInCode(purpose: PlatformEmailPurpose): string | undefined {
  if (purpose !== "admin_login" && purpose !== "shopper_login") return undefined;
  if (env.OTP_DELIVERY_URL) return undefined;
  if (env.CUSTOMER_STATIC_OTP) return env.CUSTOMER_STATIC_OTP;
  if (!env.SEND_OTP_EMAIL) return "000000";
  return undefined;
}

async function sendCodeEmail(opts: {
  email: string;
  purpose: PlatformEmailPurpose;
  subject: string;
  preheader: string;
  eyebrow: string;
  headline: string;
  body: string;
  code: string;
  footerNote?: string;
}) {
  if (env.SEND_OTP_EMAIL) {
    const text = `${opts.preheader} Code: ${opts.code}. It expires in 15 minutes.`;
    try {
      await queueTemplatedEmail({
        to: opts.email,
        subject: opts.subject,
        preheader: opts.preheader,
        category: "Account",
        eyebrow: opts.eyebrow,
        headline: opts.headline,
        bodyHtml: emailBodyParagraph(opts.body),
        code: opts.code,
        footerNote: opts.footerNote ?? "If you didn't request this, you can ignore this email.",
        text,
      });
    } catch {
      /* best-effort — dev may run without queue */
    }
  } else {
    console.info(`[auth] SEND_OTP_EMAIL=false — skipped email to ${opts.email}`);
  }

  if (env.NODE_ENV === "development") {
    return { devCode: opts.code };
  }
  return {};
}

async function upsertCode(email: string, purpose: PlatformEmailPurpose) {
  const code = staticSignInCode(purpose) ?? generateCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  await EmailVerificationModel.findOneAndUpdate(
    { email, purpose },
    { $set: { codeHash: hashCode(code), attempts: 0, expiresAt } },
    { upsert: true },
  );
  return code;
}

export async function consumeCode(email: string, purpose: PlatformEmailPurpose, code: string) {
  const fixed = staticSignInCode(purpose);
  if (fixed && code.trim() === fixed) return;

  const match = { email, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_ATTEMPTS } };
  const claimed = await EmailVerificationModel.findOneAndDelete({ ...match, codeHash: hashCode(code.trim()) });
  if (!claimed) {
    await EmailVerificationModel.updateOne(match, { $inc: { attempts: 1 } });
    throw ApiError.unauthorized("Invalid or expired code. Request a new code.");
  }
}

export async function startLoginCode(target: string, purpose: "admin_login" | "shopper_login") {
  const code = await upsertCode(target, purpose);
  if (env.OTP_DELIVERY_URL) {
    if (!env.OTP_DELIVERY_URL.startsWith("https://") || !env.OTP_DELIVERY_TOKEN)
      throw ApiError.businessRule("Configure secure OTP delivery.");
    const response = await fetch(env.OTP_DELIVERY_URL, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.OTP_DELIVERY_TOKEN },
      body: JSON.stringify({ target, purpose, code, expiresIn: 900 }),
    });
    if (!response.ok) throw ApiError.businessRule("Code delivery failed. Try again.");
    return { delivery: target.includes("@") ? "email" : "whatsapp" };
  }
  if (process.env.NODE_ENV === "test" || process.env.NODE_ENV === "development")
    return { delivery: "development", devCode: code };
  if (!env.OTP_LOCAL_DIR) throw ApiError.businessRule("Configure OTP delivery.");
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  await mkdir(env.OTP_LOCAL_DIR, { recursive: true, mode: 0o700 });
  const name = crypto
    .createHash("sha256")
    .update(purpose + ":" + target)
    .digest("hex");
  await writeFile(join(env.OTP_LOCAL_DIR, name), JSON.stringify({ code, expires: Date.now() + CODE_TTL_MS }), {
    mode: 0o600,
  });
  return { delivery: "local" };
}

async function sendPlatformWelcomeEmail(opts: { email: string; name: string; role: "brand" | "creator" }) {
  const appUrl = env.APP_PUBLIC_URL.replace(/\/$/, "");
  const roleLabel = opts.role === "brand" ? "brand" : "creator";
  const body =
    opts.role === "brand"
      ? "Your Bilva brand account is active. Sign in to explore campaigns, creators, and your dashboard."
      : "Your Bilva creator account is active. Sign in to explore campaigns, brands, and your dashboard.";

  try {
    await queueTemplatedEmail({
      to: opts.email,
      subject: "Welcome to Bilva",
      preheader: `Your ${roleLabel} account is ready.`,
      category: "Account",
      eyebrow: "Welcome",
      headline: `Welcome, ${opts.name}`,
      bodyHtml: emailBodyParagraph(body),
      ctaUrl: `${appUrl}/auth`,
      ctaLabel: "Sign in",
      text: `Welcome to Bilva, ${opts.name}!\n\n${body}\n\nSign in: ${appUrl}/auth`,
    });
  } catch {
    /* best-effort */
  }
}

export async function sendSignupVerification(emailRaw: string): Promise<{ devCode?: string }> {
  const email = emailRaw.trim().toLowerCase();
  if (await isEmailDomainBlocklisted(email)) {
    throw ApiError.forbidden("This email domain is not allowed.");
  }

  const user = await UserModel.findOne({ email }).lean();
  if (!user) throw ApiError.notFound("Account not found.");
  if (user.role === "shopper") {
    throw ApiError.badRequest("Shopper accounts use email code sign-in on Bilva.");
  }
  if (user.emailVerifiedAt) {
    throw ApiError.businessRule("Email is already verified.");
  }

  const code = await upsertCode(email, "signup_verify");
  return sendCodeEmail({
    email,
    purpose: "signup_verify",
    subject: "Verify your Bilva email",
    preheader: "Enter this code to activate your account.",
    eyebrow: "Account verification",
    headline: "Verify your email",
    body: "Enter this code in Bilva to verify your email and access your dashboard.",
    code,
  });
}

export async function verifySignupEmail(opts: { email: string; code: string }): Promise<{
  pub_id: string;
  name: string;
  email: string;
  role: "brand" | "creator";
  emailVerifiedAt: Date;
}> {
  const email = opts.email.trim().toLowerCase();
  await consumeCode(email, "signup_verify", opts.code);

  const user = await UserModel.findOne({ email });
  if (!user) throw ApiError.notFound("Account not found.");
  if (user.role !== "brand" && user.role !== "creator") {
    throw ApiError.badRequest("Invalid account type.");
  }
  if (user.emailVerifiedAt) {
    return {
      pub_id: user.pub_id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt,
    };
  }

  user.emailVerifiedAt = new Date();
  await user.save();

  await sendPlatformWelcomeEmail({
    email: user.email,
    name: user.name,
    role: user.role,
  });

  return {
    pub_id: user.pub_id,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerifiedAt: user.emailVerifiedAt,
  };
}

export async function sendPasswordReset(emailRaw: string): Promise<{ devCode?: string } | { ok: true }> {
  const email = emailRaw.trim().toLowerCase();
  if (await isEmailDomainBlocklisted(email)) {
    return { ok: true };
  }

  const user = await UserModel.findOne({ email }).lean();
  if (!user || !user.passwordHash || user.role === "shopper") {
    return { ok: true };
  }

  const code = await upsertCode(email, "password_reset");
  const meta = await sendCodeEmail({
    email,
    purpose: "password_reset",
    subject: "Reset your Bilva password",
    preheader: "Use this code to choose a new password.",
    eyebrow: "Password reset",
    headline: "Reset your password",
    body: "Enter this code in Bilva to set a new password for your account.",
    code,
  });
  return meta.devCode ? { devCode: meta.devCode } : { ok: true };
}

export async function resetPasswordWithCode(opts: {
  email: string;
  code: string;
  password: string;
}): Promise<void> {
  const email = opts.email.trim().toLowerCase();
  await consumeCode(email, "password_reset", opts.code);

  const user = await UserModel.findOne({ email });
  if (!user || !user.passwordHash || user.role === "shopper") {
    throw ApiError.notFound("Account not found.");
  }

  user.passwordHash = await bcrypt.hash(opts.password, 12);
  user.refreshTokenIds = [];
  await user.save();
}

const STAFF_ROLES = new Set(["staff", "admin"]);

/** Step 1 of admin sign-in. Silent for unknown / non-staff emails so accounts can't be enumerated. */
export async function sendAdminLoginCode(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  const user = await UserModel.findOne({ email }).lean();
  const otpDelivery = env.OTP_DELIVERY_URL ? "email" : "local";
  if (!user || !STAFF_ROLES.has(user.role)) return { otpDelivery };
  return { ...(await startLoginCode(email, "admin_login")), otpDelivery };
}

export async function verifyAdminLoginCode(emailRaw: string, code: string) {
  const email = emailRaw.trim().toLowerCase();
  await consumeCode(email, "admin_login", code);
  const user = await UserModel.findOne({ email }).select("+mfaSecretEnc +mfaPendingSecretEnc");
  if (!user || !STAFF_ROLES.has(user.role)) throw ApiError.unauthorized("Invalid code.");
  return user;
}

export function requireEmailVerified(user: { role: string; emailVerifiedAt?: Date | null }) {
  if (user.role !== "brand" && user.role !== "creator") return;
  if (!user.emailVerifiedAt) {
    throw ApiError.forbidden("Please verify your email before signing in.");
  }
}

/** On login: send a fresh verification code, then reject with details for the client. */
export async function rejectUnverifiedLogin(user: {
  email: string;
  role: string;
  emailVerifiedAt?: Date | null;
}): Promise<void> {
  if (user.role !== "brand" && user.role !== "creator") return;
  if (user.emailVerifiedAt) return;

  const meta = await sendSignupVerification(user.email);
  throw ApiError.forbidden("Please verify your email before signing in. A verification code has been sent.", {
    verificationSent: true,
    ...meta,
  });
}
