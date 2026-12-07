import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  env,
  newId,
  rateLimit,
  requireAuth,
  requireRole,
  signAccess,
  signRefresh,
  UserModel,
  validate,
} from "../lib/index.js";

/**
 * Customer (shopper) sign-in and sign-up on the landing site: mobile number + one-time code.
 *
 * A session is issued only after the code matches. Sign-in never creates an account.
 * Sign-up creates the shopper, then issues the session.
 *
 * The code is currently a static value from `CUSTOMER_STATIC_OTP`. Replace the comparison
 * with a real OTP provider later; the session rules stay the same.
 *
 * Logout reuses `POST /auth/logout`, which revokes the refresh token for any signed-in user.
 */
export const customerAuthRouter = Router();

const IN_COUNTRY_CODE = "+91";

/** Accepts `9876543210`, `+919876543210` or `919876543210`; returns E.164 or null. */
const toE164 = (raw: string): string | null => {
  const digits = raw.replace(/\D/g, "");
  const national = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return /^\d{10}$/.test(national) ? `${IN_COUNTRY_CODE}${national}` : null;
};

const requireOtpConfigured = (): string => {
  if (!env.CUSTOMER_STATIC_OTP) {
    throw ApiError.businessRule("Mobile sign-in is not available right now.");
  }
  return env.CUSTOMER_STATIC_OTP;
};

const codesMatch = (given: string, expected: string) => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const phoneBody = z.object({ phone: z.string().min(10).max(20) });

const issueShopperSession = async (user: { _id: unknown; pub_id: string; name: string; phone?: string | null; role: string }) => {
  const accessToken = signAccess({ sub: user.pub_id, role: "shopper" });
  const refreshTokenId = newId("rti");
  const refreshToken = signRefresh({ sub: user.pub_id, jti: refreshTokenId });
  await UserModel.updateOne(
    { _id: user._id },
    { $push: { refreshTokenIds: refreshTokenId }, $set: { lastLoginAt: new Date() } },
  );
  return {
    access_token: accessToken,
    accessToken,
    refresh_token: refreshToken,
    refreshToken,
    expires_in: env.JWT_ACCESS_TTL,
    user: { id: user.pub_id, name: user.name, phone: user.phone ?? null, role: "shopper" },
  };
};

customerAuthRouter.post(
  "/start",
  rateLimit({ bucket: "customer-otp-start", windowSeconds: 60, max: 10 }),
  validate({ body: phoneBody }),
  asyncHandler(async (req, res) => {
    requireOtpConfigured();
    const phone = toE164((req.body as z.infer<typeof phoneBody>).phone);
    if (!phone) throw ApiError.badRequest("Enter a valid 10-digit mobile number.");
    const existing = await UserModel.findOne({ phone }).select("role").lean();
    res.json({
      ok: true,
      step: "otp",
      exists: existing?.role === "shopper",
      maskedPhone: `${IN_COUNTRY_CODE} •••••• ${phone.slice(-4)}`,
    });
  }),
);

const verifyBody = z.object({
  phone: z.string().min(10).max(20),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
});

customerAuthRouter.post(
  "/verify",
  rateLimit({ bucket: "customer-otp-verify", windowSeconds: 60, max: 20 }),
  validate({ body: verifyBody }),
  asyncHandler(async (req, res) => {
    const expected = requireOtpConfigured();
    const { phone: rawPhone, code } = req.body as z.infer<typeof verifyBody>;
    const phone = toE164(rawPhone);
    if (!phone) throw ApiError.badRequest("Enter a valid 10-digit mobile number.");
    if (!codesMatch(code, expected)) throw ApiError.unauthorized("That code is not correct. Please try again.");

    const user = await UserModel.findOne({ phone });
    if (!user) {
      throw ApiError.notFound("No account for this number. Create an account to continue.");
    }
    if (user.role !== "shopper") {
      throw ApiError.forbidden("This number cannot be used for customer sign-in.");
    }

    res.json(await issueShopperSession(user));
  }),
);

const signupBody = verifyBody.extend({
  name: z.string().trim().min(2, "Enter your name").max(80),
});

customerAuthRouter.post(
  "/signup",
  rateLimit({ bucket: "customer-signup", windowSeconds: 60, max: 10 }),
  validate({ body: signupBody }),
  asyncHandler(async (req, res) => {
    const expected = requireOtpConfigured();
    const body = req.body as z.infer<typeof signupBody>;
    const phone = toE164(body.phone);
    if (!phone) throw ApiError.badRequest("Enter a valid 10-digit mobile number.");
    if (!codesMatch(body.code, expected)) {
      throw ApiError.unauthorized("That code is not correct. Please try again.");
    }

    const existing = await UserModel.findOne({ phone });
    if (existing?.role === "shopper") {
      throw ApiError.conflict("This number already has an account. Sign in instead.");
    }
    if (existing) {
      throw ApiError.forbidden("This number cannot be used to create an account.");
    }

    const digits = phone.slice(1);
    const user = await UserModel.create({
      email: `phone-${digits}@customers.bilwa.local`,
      phone,
      name: body.name.trim(),
      role: "shopper",
      authProvider: "phone",
      emailVerifiedAt: new Date(),
    });

    res.status(201).json(await issueShopperSession(user));
  }),
);

/** Signed-in customer profile (used to confirm a session on the landing site). */
customerAuthRouter.get(
  "/me",
  requireAuth,
  requireRole("shopper"),
  asyncHandler(async (req, res) => {
    const user = await UserModel.findOne({ pub_id: req.user!.sub }).lean();
    if (!user) throw ApiError.unauthorized("Session user not found");
    res.json({ id: user.pub_id, name: user.name, phone: user.phone ?? null, role: user.role });
  }),
);
