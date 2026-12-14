import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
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
  verifyRefresh,
} from "../lib/index.js";
import type { AppRole } from "../lib/auth/jwt.js";
import { sendAdminLoginCode, verifyAdminLoginCode } from "../lib/auth/platformEmailAuth.js";
import {
  decryptMfaSecret,
  encryptMfaSecret,
  generateTotpSecret,
  totpAuthUrl,
  verifyTotp,
} from "../lib/auth/totp.js";

export const bilvaAuthRouter = Router();

const STAFF_ROLES = new Set<AppRole>(["staff", "admin"]);
/** Roles allowed to keep a session alive via refresh: CRM staff and landing-site customers. */
const SESSION_ROLES = new Set<AppRole>(["staff", "admin", "shopper"]);

const issueTokens = (sub: string, role: AppRole) => {
  const accessToken = signAccess({ sub, role });
  const refreshTokenId = newId("rti");
  const refreshToken = signRefresh({ sub, jti: refreshTokenId });
  return { accessToken, refreshToken, refreshTokenId };
};

const tokenResponse = (tokens: { accessToken: string; refreshToken: string }) => ({
  access_token: tokens.accessToken,
  accessToken: tokens.accessToken,
  refresh_token: tokens.refreshToken,
  refreshToken: tokens.refreshToken,
  expires_in: env.JWT_ACCESS_TTL,
});

/* ─── Admin sign-in: email OTP, then authenticator only when enabled ──────
 * MFA is off until the admin turns it on from Settings. Tokens are issued
 * after the email code when MFA is off, and after the authenticator when it is on.
 */

const MFA_CHALLENGE_TTL_SECONDS = 10 * 60;
// Separate secret so a challenge token can never pass `requireAuth` as an access token.
const mfaChallengeSecret = () => `${env.JWT_ACCESS_SECRET}:bilva-admin-mfa-challenge`;

type MfaChallenge = { sub: string; mode: "setup" | "verify" };

const signMfaChallenge = (payload: MfaChallenge) =>
  jwt.sign(payload, mfaChallengeSecret(), { expiresIn: MFA_CHALLENGE_TTL_SECONDS });

const verifyMfaChallenge = (token: string): MfaChallenge => {
  try {
    const decoded = jwt.verify(token, mfaChallengeSecret());
    if (typeof decoded === "string") throw new Error("bad");
    const { sub, mode } = decoded as Partial<MfaChallenge>;
    if (!sub || (mode !== "setup" && mode !== "verify")) throw new Error("bad");
    return { sub, mode };
  } catch {
    throw ApiError.unauthorized("Sign-in session expired. Start again.");
  }
};

const adminStartBody = z.object({ email: z.string().email() });

bilvaAuthRouter.post(
  "/admin/start",
  rateLimit({ bucket: "bilva-admin-start", windowSeconds: 60, max: 10 }),
  validate({ body: adminStartBody }),
  asyncHandler(async (req, res) => {
    const { email } = req.body as z.infer<typeof adminStartBody>;
    const meta = await sendAdminLoginCode(email);
    res.json({ ok: true, step: "otp", ...meta });
  }),
);

const adminOtpBody = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/),
});

bilvaAuthRouter.post(
  "/admin/verify-otp",
  rateLimit({ bucket: "bilva-admin-otp", windowSeconds: 60, max: 20 }),
  validate({ body: adminOtpBody }),
  asyncHandler(async (req, res) => {
    const { email, code } = req.body as z.infer<typeof adminOtpBody>;
    const user = await verifyAdminLoginCode(email, code);

    if (user.mfaEnabledAt && user.mfaSecretEnc) {
      res.json({
        step: "mfa",
        challenge_token: signMfaChallenge({ sub: user.pub_id, mode: "verify" }),
      });
      return;
    }

    const tokens = issueTokens(user.pub_id, user.role as AppRole);
    await UserModel.updateOne(
      { _id: user._id },
      { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
    );
    res.json({ step: "session", ...tokenResponse(tokens) });
  }),
);

const adminMfaBody = z.object({
  challenge_token: z.string().min(20),
  code: z.string().regex(/^\d{6}$/),
});

bilvaAuthRouter.post(
  "/admin/verify-mfa",
  rateLimit({ bucket: "bilva-admin-mfa", windowSeconds: 60, max: 10 }),
  validate({ body: adminMfaBody }),
  asyncHandler(async (req, res) => {
    const { challenge_token, code } = req.body as z.infer<typeof adminMfaBody>;
    const challenge = verifyMfaChallenge(challenge_token);

    const user = await UserModel.findOne({ pub_id: challenge.sub }).select("+mfaSecretEnc +mfaPendingSecretEnc");
    if (!user || !STAFF_ROLES.has(user.role as AppRole)) {
      throw ApiError.unauthorized("Sign-in session expired. Start again.");
    }

    const enc = challenge.mode === "setup" ? user.mfaPendingSecretEnc : user.mfaSecretEnc;
    if (!enc) throw ApiError.unauthorized("Sign-in session expired. Start again.");

    const step = verifyTotp(decryptMfaSecret(enc), code);
    if (step === null || (user.mfaLastStep != null && step <= user.mfaLastStep)) {
      throw ApiError.unauthorized("Invalid authenticator code.");
    }

    const tokens = issueTokens(user.pub_id, user.role as AppRole);
    const set: Record<string, unknown> = { mfaLastStep: step, lastLoginAt: new Date() };
    const unset: Record<string, ""> = {};
    if (challenge.mode === "setup") {
      set["mfaSecretEnc"] = enc;
      set["mfaEnabledAt"] = new Date();
      unset["mfaPendingSecretEnc"] = "";
    }
    const changed = await UserModel.updateOne(
      {
        _id: user._id,
        $or: [{ mfaLastStep: null }, { mfaLastStep: { $lt: step } }],
        ...(challenge.mode === "setup" ? { mfaPendingSecretEnc: enc, mfaEnabledAt: null } : { mfaSecretEnc: enc }),
      },
      { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: set, $unset: unset },
    );
    if (!changed.modifiedCount) throw ApiError.unauthorized("Sign-in already consumed.");

    res.json({ ...tokenResponse(tokens), mfa_enrolled: challenge.mode === "setup" });
  }),
);

/** Password sign-in would bypass the authenticator, so it is disabled for admin access. */
bilvaAuthRouter.post("/login", (_req, _res, next) => {
  next(ApiError.forbidden("Password sign-in is disabled. Use email code sign-in."));
});

const registerBody = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128).optional(),
  name: z.string().min(1).max(120).optional(),
  role: z.enum(["staff", "admin"]).default("staff"),
});

/** Only an existing admin can add team members; they sign in via email code + authenticator. */
bilvaAuthRouter.post(
  "/register",
  requireAuth,
  requireRole("admin"),
  rateLimit({ bucket: "bilva-register", windowSeconds: 60, max: 10 }),
  validate({ body: registerBody }),
  asyncHandler(async (req, res) => {
    const { email, password, name, role } = req.body as z.infer<typeof registerBody>;
    const exists = await UserModel.findOne({ email: email.toLowerCase() }).lean();
    if (exists) throw ApiError.conflict("Email already registered");

    const displayName = name?.trim() || email.split("@")[0] || "Staff";
    const user = await UserModel.create({
      email: email.toLowerCase(),
      ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}),
      name: displayName,
      role,
      emailVerifiedAt: new Date(),
      authProvider: "email",
    });

    res.status(201).json({ id: user.pub_id, email: user.email, role: user.role });
  }),
);

const refreshBody = z
  .object({
    refresh_token: z.string().min(10).optional(),
    refreshToken: z.string().min(10).optional(),
  })
  .refine((v) => Boolean(v.refresh_token || v.refreshToken), {
    message: "refresh_token is required",
  });

bilvaAuthRouter.post(
  "/refresh",
  rateLimit({ bucket: "login-refresh", max: 60, windowSeconds: 60 }),
  validate({ body: refreshBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof refreshBody>;
    const refreshToken = body.refresh_token || body.refreshToken!;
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
    if (!SESSION_ROLES.has(user.role as AppRole)) {
      throw ApiError.forbidden("Sign-in required");
    }

    const tokens = issueTokens(user.pub_id, user.role as AppRole);
    const rotated = await UserModel.updateOne(
      { _id: user._id, refreshTokenIds: decoded.jti },
      { $set: { "refreshTokenIds.$": tokens.refreshTokenId } },
    );
    if (!rotated.modifiedCount) throw ApiError.unauthorized("Refresh token revoked");
    res.json(tokenResponse(tokens));
  }),
);

bilvaAuthRouter.post(
  "/logout",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as { refresh_token?: string; refreshToken?: string };
    const refreshToken = body.refresh_token || body.refreshToken;
    if (refreshToken) {
      try {
        const decoded = verifyRefresh(refreshToken);
        await UserModel.updateOne({ pub_id: req.user!.sub }, { $pull: { refreshTokenIds: decoded.jti } });
      } catch {
        // Ignore invalid refresh on logout.
      }
    } else if (req.user?.sub) {
      await UserModel.updateOne({ pub_id: req.user.sub }, { $set: { refreshTokenIds: [] } });
    }
    res.json({ ok: true });
  }),
);

bilvaAuthRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await UserModel.findOne({ pub_id: req.user!.sub }).lean();
    if (!user) throw ApiError.unauthorized("Session user not found");
    if (!STAFF_ROLES.has(user.role as AppRole)) {
      throw ApiError.forbidden("Staff access required");
    }
    res.json({
      id: user.pub_id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl ?? null,
      emailVerifiedAt: user.emailVerifiedAt ?? null,
      mfaEnabled: Boolean(user.mfaEnabledAt),
      createdAt: user.createdAt,
    });
  }),
);

const mfaCodeBody = z.object({ code: z.string().regex(/^\d{6}$/) });

async function staffUser(sub: string) {
  const user = await UserModel.findOne({ pub_id: sub }).select("+mfaSecretEnc +mfaPendingSecretEnc");
  if (!user || !STAFF_ROLES.has(user.role as AppRole)) {
    throw ApiError.forbidden("Staff access required");
  }
  return user;
}

/** Start authenticator enrolment from Settings. Does not change login until confirmed. */
bilvaAuthRouter.post(
  "/mfa/setup",
  requireAuth,
  rateLimit({ bucket: "bilva-mfa-setup", windowSeconds: 60, max: 10 }),
  asyncHandler(async (req, res) => {
    const user = await staffUser(req.user!.sub);
    if (user.mfaEnabledAt && user.mfaSecretEnc) {
      throw ApiError.conflict("Authenticator is already on. Turn it off before setting up a new one.");
    }
    const secret = generateTotpSecret();
    await UserModel.updateOne({ _id: user._id }, { $set: { mfaPendingSecretEnc: encryptMfaSecret(secret) } });
    res.json({
      secret,
      otpauth_url: totpAuthUrl({ secret, account: user.email }),
    });
  }),
);

/** Confirm the code from the authenticator app and require it on the next sign-in. */
bilvaAuthRouter.post(
  "/mfa/confirm",
  requireAuth,
  rateLimit({ bucket: "bilva-mfa-confirm", windowSeconds: 60, max: 10 }),
  validate({ body: mfaCodeBody }),
  asyncHandler(async (req, res) => {
    const { code } = req.body as z.infer<typeof mfaCodeBody>;
    const user = await staffUser(req.user!.sub);
    if (!user.mfaPendingSecretEnc) {
      throw ApiError.businessRule("Start authenticator setup before confirming a code.");
    }
    const step = verifyTotp(decryptMfaSecret(user.mfaPendingSecretEnc), code);
    if (step === null || (user.mfaLastStep != null && step <= user.mfaLastStep)) {
      throw ApiError.unauthorized("Invalid authenticator code.");
    }
    const changed = await UserModel.updateOne(
      { _id: user._id, mfaPendingSecretEnc: user.mfaPendingSecretEnc },
      {
        $set: {
          mfaSecretEnc: user.mfaPendingSecretEnc,
          mfaEnabledAt: new Date(),
          mfaLastStep: step,
        },
        $unset: { mfaPendingSecretEnc: "" },
      },
    );
    if (!changed.modifiedCount) throw ApiError.conflict("Authenticator setup was already finished.");
    res.json({ mfaEnabled: true });
  }),
);

/** Turn authenticator off. The current code is required so a stolen session cannot skip it. */
bilvaAuthRouter.post(
  "/mfa/disable",
  requireAuth,
  rateLimit({ bucket: "bilva-mfa-disable", windowSeconds: 60, max: 10 }),
  validate({ body: mfaCodeBody }),
  asyncHandler(async (req, res) => {
    const { code } = req.body as z.infer<typeof mfaCodeBody>;
    const user = await staffUser(req.user!.sub);
    if (!user.mfaEnabledAt || !user.mfaSecretEnc) {
      res.json({ mfaEnabled: false });
      return;
    }
    const step = verifyTotp(decryptMfaSecret(user.mfaSecretEnc), code);
    if (step === null || (user.mfaLastStep != null && step <= user.mfaLastStep)) {
      throw ApiError.unauthorized("Invalid authenticator code.");
    }
    await UserModel.updateOne(
      { _id: user._id },
      {
        $set: { mfaLastStep: step },
        $unset: { mfaSecretEnc: "", mfaPendingSecretEnc: "", mfaEnabledAt: "" },
      },
    );
    res.json({ mfaEnabled: false });
  }),
);
