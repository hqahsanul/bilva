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
 * Customer (shopper) sign-in on the landing site: mobile number + one-time code.
 *
 * The code is currently a static value from `CUSTOMER_STATIC_OTP` so the flow can be built and
 * tested end to end. Replace `verifyCustomerCode` with a real OTP provider later; nothing else
 * in the flow changes.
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

customerAuthRouter.post(
  "/start",
  rateLimit({ bucket: "customer-otp-start", windowSeconds: 60, max: 10 }),
  validate({ body: phoneBody }),
  asyncHandler(async (req, res) => {
    requireOtpConfigured();
    const phone = toE164((req.body as z.infer<typeof phoneBody>).phone);
    if (!phone) throw ApiError.badRequest("Enter a valid 10-digit mobile number.");
    res.json({ ok: true, step: "otp", maskedPhone: `${IN_COUNTRY_CODE} •••••• ${phone.slice(-4)}` });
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

    let user = await UserModel.findOne({ phone });
    if (!user) {
      const digits = phone.slice(1);
      user = await UserModel.create({
        // Email is required by the schema; customers have no email yet, so use an internal placeholder.
        email: `phone-${digits}@customers.bilwa.local`,
        phone,
        name: "Customer",
        role: "shopper",
        authProvider: "phone",
        emailVerifiedAt: new Date(),
      });
    }
    if (user.role !== "shopper") {
      throw ApiError.forbidden("This number cannot be used for customer sign-in.");
    }

    const accessToken = signAccess({ sub: user.pub_id, role: "shopper" });
    const refreshTokenId = newId("rti");
    const refreshToken = signRefresh({ sub: user.pub_id, jti: refreshTokenId });
    await UserModel.updateOne(
      { _id: user._id },
      { $push: { refreshTokenIds: refreshTokenId }, $set: { lastLoginAt: new Date() } },
    );

    res.json({
      access_token: accessToken,
      accessToken,
      refresh_token: refreshToken,
      refreshToken,
      expires_in: env.JWT_ACCESS_TTL,
      user: { id: user.pub_id, name: user.name, phone: user.phone ?? phone, role: user.role },
    });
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
