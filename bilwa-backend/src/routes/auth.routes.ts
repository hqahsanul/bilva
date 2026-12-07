import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import {
  AgencyModel,
  ApiError,
  asyncHandler,
  BrandModel,
  CreatorModel,
  rateLimit,
  requireAuth,
  serializeMediaValue,
  signAccess,
  signRefresh,
  UserModel,
  validate,
  verifyRefresh,
  WalletModel,
  newId,
  publish,
  Topics,
} from "../lib/index.js";
import { hashAgencyInviteToken } from "../lib/agency/invite.js";
import { provisionAgencyBrandAccount } from "../lib/agency/provision.js";
import { startLinkmeEmailVerification, verifyLinkmeEmailCode } from "../lib/auth/linkmeEmailVerify.js";
import {
  rejectUnverifiedLogin,
  resetPasswordWithCode,
  sendPasswordReset,
  sendSignupVerification,
  verifySignupEmail,
} from "../lib/auth/platformEmailAuth.js";
import type { AppRole } from "../lib/auth/jwt.js";
import { toSessionUser } from "../lib/auth/sessionUser.js";

export const authRouter = Router();

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await UserModel.findOne({ pub_id: req.user!.sub }).lean();
    if (!user) throw ApiError.unauthorized("Session user not found");
    let avatarUrl: string | null | undefined = user.avatarUrl ?? null;
    let agency: {
      id: string;
      name: string;
      commissionPercent: number;
      status: string;
    } | null = null;

    if (user.role === "brand") {
      const brand = await BrandModel.findOne({ userId: req.authUserId }).lean();
      if (brand?.logoUrl) avatarUrl = brand.logoUrl;
      if (brand?.agencyId) {
        const ag = await AgencyModel.findById(brand.agencyId).lean();
        if (ag) {
          agency = {
            id: ag.pub_id,
            name: ag.name,
            commissionPercent: ag.commissionPercent,
            status: ag.status,
          };
        }
      }
    } else if (user.role === "creator") {
      const creator = await CreatorModel.findOne({ userId: req.authUserId }).lean();
      if (creator?.img) avatarUrl = creator.img;
    }
    res.json({
      id: user.pub_id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: serializeMediaValue(avatarUrl ?? null) ?? null,
      createdAt: user.createdAt,
      emailVerifiedAt: user.emailVerifiedAt ?? null,
      agency,
      isAgencyAccount: !!agency,
    });
  }),
);

const credentialSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const signupSchema = credentialSchema.extend({
  name: z.string().min(1).max(120),
  role: z.enum(["brand", "creator"]),
});

const issueTokens = (sub: string, role: AppRole) => {
  const accessToken = signAccess({ sub, role });
  const refreshTokenId = newId("rti");
  const refreshToken = signRefresh({ sub, jti: refreshTokenId });
  return { accessToken, refreshToken, refreshTokenId };
};

authRouter.post(
  "/signup",
  rateLimit({ bucket: "signup", windowSeconds: 60, max: 10 }),
  validate({ body: signupSchema }),
  asyncHandler(async (req, res) => {
    const { email, password, name, role } = req.body as z.infer<typeof signupSchema>;
    const { isEmailDomainBlocklisted } = await import("../lib/trust/blocklist.js");
    if (await isEmailDomainBlocklisted(email)) {
      throw ApiError.forbidden("Registration is not available for this email domain.");
    }
    const exists = await UserModel.findOne({ email }).lean();
    if (exists) throw ApiError.conflict("Email already registered");

    if (role === "brand") {
      const pendingAgency = await AgencyModel.findOne({
        contactEmail: email.toLowerCase(),
        status: "invited",
        inviteTokenHash: { $exists: true, $ne: null },
      }).lean();
      if (pendingAgency) {
        throw ApiError.forbidden(
          "This email has a pending agency invitation. Use the invite link from Bilva to activate your account.",
        );
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await UserModel.create({ email, passwordHash, name, role });

    if (role === "brand") {
      await BrandModel.create({ userId: user._id, name });
    } else {
      await CreatorModel.create({
        userId: user._id,
        name,
        handle: `@${email.split("@")[0]}`,
      });
    }
    await WalletModel.create({ userId: user._id });

    await publish(Topics.AuditEvent, {
      action: "user.signup",
      targetType: "user",
      targetId: user.pub_id,
      meta: { role },
    });

    const verifyMeta = await sendSignupVerification(email);

    res.status(201).json({
      ok: true,
      email: user.email,
      message: "Verification code sent. Check your email to activate your account.",
      ...verifyMeta,
    });
  }),
);

const verifyEmailBody = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/),
});

authRouter.post(
  "/verify-email",
  rateLimit({ bucket: "verify-email", windowSeconds: 60, max: 20 }),
  validate({ body: verifyEmailBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof verifyEmailBody>;
    const verified = await verifySignupEmail({ email: body.email, code: body.code });
    const tokens = issueTokens(verified.pub_id, verified.role);
    await UserModel.updateOne(
      { pub_id: verified.pub_id },
      { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
    );
    res.json({
      user: toSessionUser(verified),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  }),
);

const resendVerificationBody = z.object({
  email: z.string().email(),
});

authRouter.post(
  "/resend-verification",
  rateLimit({ bucket: "resend-verification", windowSeconds: 60, max: 6 }),
  validate({ body: resendVerificationBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof resendVerificationBody>;
    const meta = await sendSignupVerification(body.email);
    res.json({
      ok: true,
      message: "Verification code sent.",
      ...meta,
    });
  }),
);

const forgotPasswordBody = z.object({
  email: z.string().email(),
});

authRouter.post(
  "/forgot-password",
  rateLimit({ bucket: "forgot-password", windowSeconds: 60, max: 6 }),
  validate({ body: forgotPasswordBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof forgotPasswordBody>;
    const meta = await sendPasswordReset(body.email);
    res.json({
      ok: true,
      message: "If an account exists for that email, a reset code has been sent.",
      ...meta,
    });
  }),
);

const resetPasswordBody = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(8).max(128),
});

authRouter.post(
  "/reset-password",
  rateLimit({ bucket: "reset-password", windowSeconds: 60, max: 15 }),
  validate({ body: resetPasswordBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof resetPasswordBody>;
    await resetPasswordWithCode(body);
    res.json({ ok: true, message: "Password updated. You can sign in now." });
  }),
);

authRouter.post(
  "/login",
  rateLimit({ bucket: "login", windowSeconds: 60, max: 20 }),
  validate({ body: credentialSchema }),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof credentialSchema>;
    const user = await UserModel.findOne({ email });
    if (!user) throw ApiError.unauthorized("Invalid credentials");
    if (!user.passwordHash) {
      throw ApiError.unauthorized("Use the email code sent to you on Bilva to sign in.");
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw ApiError.unauthorized("Invalid credentials");
    await rejectUnverifiedLogin(user);

    const tokens = issueTokens(user.pub_id, user.role as AppRole);
    await UserModel.updateOne(
      { _id: user._id },
      { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
    );

    res.json({
      user: toSessionUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  }),
);

authRouter.post(
  "/refresh",
  validate({ body: z.object({ refreshToken: z.string().min(10) }) }),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as { refreshToken: string };
    let decoded: ReturnType<typeof verifyRefresh>;
    try {
      decoded = verifyRefresh(refreshToken);
    } catch {
      throw ApiError.unauthorized("Invalid refresh token");
    }
    const user = await UserModel.findOne({ pub_id: decoded.sub });
    if (!user || !user.refreshTokenIds.includes(decoded.jti)) {
      throw ApiError.unauthorized("Refresh token revoked");
    }
    const tokens = issueTokens(user.pub_id, user.role as AppRole);
    await UserModel.updateOne(
      { _id: user._id },
      {
        $pull: { refreshTokenIds: decoded.jti },
        $push: { refreshTokenIds: tokens.refreshTokenId },
      },
    );
    res.json({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
  }),
);

const linkmeStartBody = z.object({
  email: z.string().email(),
  storeSlug: z.string().min(1).max(80).optional(),
});

authRouter.post(
  "/linkme/start",
  rateLimit({ bucket: "linkme-auth-start", windowSeconds: 60, max: 8 }),
  validate({ body: linkmeStartBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof linkmeStartBody>;
    const meta = await startLinkmeEmailVerification({
      email: body.email,
      storeSlug: body.storeSlug,
    });
    res.json({ ok: true, ...meta });
  }),
);

const linkmeVerifyBody = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/),
  storeSlug: z.string().min(1).max(80).optional(),
});

authRouter.post(
  "/linkme/verify",
  rateLimit({ bucket: "linkme-auth-verify", windowSeconds: 60, max: 20 }),
  validate({ body: linkmeVerifyBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof linkmeVerifyBody>;
    const verified = await verifyLinkmeEmailCode({
      email: body.email,
      code: body.code,
      storeSlug: body.storeSlug,
    });
    const tokens = issueTokens(verified.pub_id, verified.role);
    await UserModel.updateOne(
      { pub_id: verified.pub_id },
      { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
    );
    res.json({
      user: toSessionUser(verified),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  }),
);

authRouter.get(
  "/agency-invite/:token",
  asyncHandler(async (req, res) => {
    const token = String(req.params.token ?? "");
    if (!token) throw ApiError.badRequest("Invite token required");
    const hash = hashAgencyInviteToken(token);
    const agency = await AgencyModel.findOne({ inviteTokenHash: hash }).lean();
    if (!agency) throw ApiError.notFound("Invite not found or already used");
    if (agency.inviteExpiresAt && agency.inviteExpiresAt < new Date()) {
      throw ApiError.badRequest("Invite has expired");
    }
    if (agency.status === "active" && agency.userId) {
      throw ApiError.conflict("Invite already accepted");
    }
    res.json({
      agencyName: agency.name,
      contactEmail: agency.contactEmail,
      commissionPercent: agency.commissionPercent,
      inviteExpiresAt: agency.inviteExpiresAt,
    });
  }),
);

const acceptAgencyInviteBody = z.object({
  token: z.string().min(16),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(120).optional(),
});

authRouter.post(
  "/accept-agency-invite",
  rateLimit({ bucket: "agency-invite", windowSeconds: 60, max: 15 }),
  validate({ body: acceptAgencyInviteBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof acceptAgencyInviteBody>;
    const hash = hashAgencyInviteToken(body.token);
    const agency = await AgencyModel.findOne({ inviteTokenHash: hash });
    if (!agency) throw ApiError.notFound("Invite not found or already used");
    if (agency.inviteExpiresAt && agency.inviteExpiresAt < new Date()) {
      throw ApiError.badRequest("Invite has expired");
    }
    if (agency.userId) throw ApiError.conflict("Invite already accepted");

    await provisionAgencyBrandAccount({
      agency,
      password: body.password,
      name: body.name,
    });

    const user = await UserModel.findById(agency.userId).lean();
    if (!user) throw ApiError.internal("Failed to provision agency account");

    const tokens = issueTokens(user.pub_id, "brand");
    await UserModel.updateOne(
      { _id: user._id },
      { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
    );

    res.status(201).json({
      user: toSessionUser(user),
      agency: {
        id: agency.pub_id,
        name: agency.name,
        commissionPercent: agency.commissionPercent,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  }),
);

authRouter.post(
  "/logout",
  validate({ body: z.object({ refreshToken: z.string().min(10) }) }),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as { refreshToken: string };
    try {
      const decoded = verifyRefresh(refreshToken);
      await UserModel.updateOne({ pub_id: decoded.sub }, { $pull: { refreshTokenIds: decoded.jti } });
    } catch {
      /* swallow */
    }
    res.status(204).end();
  }),
);
