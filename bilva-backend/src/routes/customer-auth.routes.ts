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
  BilvaCustomerModel,
  BilvaOrderModel,
  BilvaOrderItemModel,
  validate,
} from "../lib/index.js";

/**
 * Customer (shopper) sign-in and sign-up on the landing site.
 *
 * Channels:
 * - phone → one-time code delivered via WhatsApp (static `CUSTOMER_STATIC_OTP` for now)
 * - email → one-time code delivered by email (same static code until real OTP is wired)
 *
 * A session is issued only after the code matches. Sign-in never creates an account.
 * Sign-up creates the shopper, then issues the session.
 */
export const customerAuthRouter = Router();

const IN_COUNTRY_CODE = "+91";

/** Accepts `9876543210`, `+919876543210` or `919876543210`; returns E.164 or null. */
const toE164 = (raw: string): string | null => {
  const digits = raw.replace(/\D/g, "");
  const national = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return /^\d{10}$/.test(national) ? `${IN_COUNTRY_CODE}${national}` : null;
};

const normalizeEmail = (raw: string): string | null => {
  const email = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (email.endsWith("@customers.bilva.local")) return null;
  return email;
};

const requireOtpConfigured = (): string => {
  if (!env.CUSTOMER_STATIC_OTP) {
    throw ApiError.businessRule("Customer sign-in is not available right now.");
  }
  return env.CUSTOMER_STATIC_OTP;
};

const codesMatch = (given: string, expected: string) => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const channelSchema = z.enum(["phone", "email"]);

const startBody = z
  .object({
    channel: channelSchema.default("phone"),
    phone: z.string().min(10).max(20).optional(),
    email: z.string().min(3).max(120).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.channel === "phone" && !value.phone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid 10-digit mobile number.", path: ["phone"] });
    }
    if (value.channel === "email" && !value.email) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid email address.", path: ["email"] });
    }
  });

const verifyBody = z
  .object({
    channel: channelSchema.default("phone"),
    phone: z.string().min(10).max(20).optional(),
    email: z.string().min(3).max(120).optional(),
    code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  })
  .superRefine((value, ctx) => {
    if (value.channel === "phone" && !value.phone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid 10-digit mobile number.", path: ["phone"] });
    }
    if (value.channel === "email" && !value.email) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid email address.", path: ["email"] });
    }
  });

const signupBody = verifyBody.and(
  z.object({
    name: z.string().trim().min(2, "Enter your name").max(80),
  }),
);

type ShopperUser = {
  _id: unknown;
  pub_id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  role: string;
};

const issueShopperSession = async (user: ShopperUser) => {
  const accessToken = signAccess({ sub: user.pub_id, role: "shopper" });
  const refreshTokenId = newId("rti");
  const refreshToken = signRefresh({ sub: user.pub_id, jti: refreshTokenId });
  await UserModel.updateOne(
    { _id: user._id },
    { $push: { refreshTokenIds: refreshTokenId }, $set: { lastLoginAt: new Date() } },
  );
  const email =
    user.email && !String(user.email).endsWith("@customers.bilva.local") ? user.email : null;
  return {
    access_token: accessToken,
    accessToken,
    refresh_token: refreshToken,
    refreshToken,
    expires_in: env.JWT_ACCESS_TTL,
    user: {
      id: user.pub_id,
      name: user.name,
      phone: user.phone ?? null,
      email,
      role: "shopper",
    },
  };
};

const resolvePhone = (raw?: string) => {
  const phone = raw ? toE164(raw) : null;
  if (!phone) throw ApiError.badRequest("Enter a valid 10-digit mobile number.");
  return phone;
};

const resolveEmail = (raw?: string) => {
  const email = raw ? normalizeEmail(raw) : null;
  if (!email) throw ApiError.badRequest("Enter a valid email address.");
  return email;
};

customerAuthRouter.post(
  "/start",
  rateLimit({ bucket: "customer-otp-start", windowSeconds: 60, max: 10 }),
  validate({ body: startBody }),
  asyncHandler(async (req, res) => {
    requireOtpConfigured();
    const body = req.body as z.infer<typeof startBody>;
    const channel = body.channel ?? "phone";

    if (channel === "email") {
      const email = resolveEmail(body.email);
      const existing = await UserModel.findOne({ email }).select("role").lean();
      if (existing && existing.role !== "shopper") {
        throw ApiError.forbidden("This email cannot be used for customer sign-in.");
      }
      const [local, domain] = email.split("@");
      const maskedLocal =
        local.length <= 2 ? `${local[0] ?? "*"}*` : `${local.slice(0, 2)}${"•".repeat(Math.min(local.length - 2, 6))}`;
      res.json({
        ok: true,
        step: "otp",
        channel: "email",
        delivery: "email",
        exists: existing?.role === "shopper",
        maskedEmail: `${maskedLocal}@${domain}`,
      });
      return;
    }

    const phone = resolvePhone(body.phone);
    const existing = await UserModel.findOne({ phone }).select("role").lean();
    if (existing && existing.role !== "shopper") {
      throw ApiError.forbidden("This number cannot be used for customer sign-in.");
    }
    // WhatsApp Authentication template will send the OTP here once Cloud API is wired.
    res.json({
      ok: true,
      step: "otp",
      channel: "phone",
      delivery: "whatsapp",
      exists: existing?.role === "shopper",
      maskedPhone: `${IN_COUNTRY_CODE} •••••• ${phone.slice(-4)}`,
    });
  }),
);

customerAuthRouter.post(
  "/verify",
  rateLimit({ bucket: "customer-otp-verify", windowSeconds: 60, max: 20 }),
  validate({ body: verifyBody }),
  asyncHandler(async (req, res) => {
    const expected = requireOtpConfigured();
    const body = req.body as z.infer<typeof verifyBody>;
    if (!codesMatch(body.code, expected)) {
      throw ApiError.unauthorized("That code is not correct. Please try again.");
    }

    const channel = body.channel ?? "phone";
    if (channel === "email") {
      const email = resolveEmail(body.email);
      const user = await UserModel.findOne({ email });
      if (!user) throw ApiError.notFound("No account for this email. Create an account to continue.");
      if (user.role !== "shopper") {
        throw ApiError.forbidden("This email cannot be used for customer sign-in.");
      }
      res.json(await issueShopperSession(user));
      return;
    }

    const phone = resolvePhone(body.phone);
    const user = await UserModel.findOne({ phone });
    if (!user) throw ApiError.notFound("No account for this number. Create an account to continue.");
    if (user.role !== "shopper") {
      throw ApiError.forbidden("This number cannot be used for customer sign-in.");
    }
    res.json(await issueShopperSession(user));
  }),
);

customerAuthRouter.post(
  "/signup",
  rateLimit({ bucket: "customer-signup", windowSeconds: 60, max: 10 }),
  validate({ body: signupBody }),
  asyncHandler(async (req, res) => {
    const expected = requireOtpConfigured();
    const body = req.body as z.infer<typeof signupBody>;
    if (!codesMatch(body.code, expected)) {
      throw ApiError.unauthorized("That code is not correct. Please try again.");
    }

    const channel = body.channel ?? "phone";
    const name = body.name.trim();

    if (channel === "email") {
      const email = resolveEmail(body.email);
      const existing = await UserModel.findOne({ email });
      if (existing?.role === "shopper") {
        throw ApiError.conflict("This email already has an account. Sign in instead.");
      }
      if (existing) {
        throw ApiError.forbidden("This email cannot be used to create an account.");
      }

      const user = await UserModel.create({
        email,
        name,
        role: "shopper",
        authProvider: "email",
        emailVerifiedAt: new Date(),
      });
      res.status(201).json(await issueShopperSession(user));
      return;
    }

    const phone = resolvePhone(body.phone);
    const existing = await UserModel.findOne({ phone });
    if (existing?.role === "shopper") {
      throw ApiError.conflict("This number already has an account. Sign in instead.");
    }
    if (existing) {
      throw ApiError.forbidden("This number cannot be used to create an account.");
    }

    const digits = phone.slice(1);
    const user = await UserModel.create({
      email: `phone-${digits}@customers.bilva.local`,
      phone,
      name,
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
    const email =
      user.email && !String(user.email).endsWith("@customers.bilva.local") ? user.email : null;
    res.json({
      id: user.pub_id,
      name: user.name,
      phone: user.phone ?? null,
      email,
      role: user.role,
    });
  }),
);

function formatInr(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

/** Orders placed by the signed-in shopper, matched to the CRM customer by phone or email. */
customerAuthRouter.get(
  "/orders",
  requireAuth,
  requireRole("shopper"),
  asyncHandler(async (req, res) => {
    const user = await UserModel.findOne({ pub_id: req.user!.sub }).lean();
    if (!user) throw ApiError.unauthorized("Session user not found");

    const phone = user.phone?.trim();
    const email =
      user.email && !String(user.email).endsWith("@customers.bilva.local")
        ? String(user.email).toLowerCase()
        : "";
    const customerQuery: { phone?: string; email?: string }[] = [];
    if (phone) customerQuery.push({ phone });
    if (email) customerQuery.push({ email });
    const customers = customerQuery.length
      ? await BilvaCustomerModel.find({ $or: customerQuery }).select("_id").lean()
      : [];
    if (!customers.length) {
      res.json({ items: [] });
      return;
    }

    const orders = await BilvaOrderModel.find({
      customerId: { $in: customers.map((c) => c._id) },
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    const items = await BilvaOrderItemModel.find({
      orderId: { $in: orders.map((o) => o._id) },
    }).lean();

    res.json({
      items: orders.map((order) => ({
        orderId: order.orderId,
        date: new Date(order.createdAt ?? Date.now()).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        paymentStatus: order.paymentStatus,
        fulfilmentStatus: order.fulfilmentStatus,
        totalLabel: formatInr(order.totalAmount ?? 0),
        items: items
          .filter((item) => String(item.orderId) === String(order._id))
          .map((item) => ({
            sku: item.sku,
            name: item.name,
            subtitle: item.subtitle || item.weight || "",
            qty: item.qty,
            lineTotalLabel: formatInr(item.lineTotal ?? 0),
          })),
      })),
    });
  }),
);
