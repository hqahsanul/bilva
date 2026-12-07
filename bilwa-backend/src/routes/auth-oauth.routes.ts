import { Router } from "express";
import { createHmac } from "node:crypto";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  CreatorModel,
  env,
  newId,
  rateLimit,
  UserModel,
  validate,
  WalletModel,
} from "../lib/index.js";
import type { AppRole } from "../lib/auth/jwt.js";
import { signAccess, signRefresh } from "../lib/auth/jwt.js";
import { toSessionUser } from "../lib/auth/sessionUser.js";
import { deauthorizeMetaUserByProviderId } from "../lib/integrations/meta/dataDeletion.js";
import {
  buildInstagramLoginOAuthUrl,
  buildMetaLoginOAuthUrl,
  exchangeInstagramLoginAuthCode,
  exchangeMetaLoginCode,
  instagramLoginRedirectUri,
  metaLoginCompleteUrl,
  metaLoginErrorUrl,
  signMetaLoginState,
  signOAuthExchangeTicket,
  verifyMetaLoginState,
  verifyOAuthExchangeTicket,
} from "../lib/integrations/meta/login.js";
import { isInstagramStoreConfigured, isMetaAppConfigured } from "../lib/integrations/meta/graph.js";
import {
  buildGoogleLoginOAuthUrl,
  exchangeGoogleCode,
  fetchGoogleUserInfo,
  googleLoginRedirectUri,
  isGoogleConfigured,
  signGoogleLoginState,
  verifyGoogleLoginState,
} from "../lib/integrations/google/oauth.js";
import {
  isXConfigured,
  generatePkcePair,
  buildXLoginOAuthUrl,
  signXLoginState,
  verifyXLoginState,
  exchangeXCode,
  fetchXUserProfile,
} from "../lib/integrations/x/oauth.js";

export const authOAuthRouter = Router();

const issueTokens = (sub: string, role: AppRole) => {
  const accessToken = signAccess({ sub, role });
  const refreshTokenId = newId("rti");
  const refreshToken = signRefresh({ sub, jti: refreshTokenId });
  return { accessToken, refreshToken, refreshTokenId };
};

const oauthStartQuery = z.object({
  mode: z.enum(["signin", "signup"]).default("signin"),
  role: z.enum(["brand", "creator"]).optional(),
  redirect: z.string().max(500).optional(),
});

function startMetaOAuth(provider: "facebook" | "instagram") {
  return asyncHandler(async (req, res) => {
    if (!isMetaAppConfigured()) {
      if (env.NODE_ENV === "development") {
        throw ApiError.businessRule("Set META_APP_ID and META_APP_SECRET to enable Meta login.");
      }
      throw ApiError.businessRule("Meta login is not configured.");
    }
    const q = oauthStartQuery.parse(req.query);
    if (q.mode === "signup" && !q.role) {
      throw ApiError.badRequest("role is required for signup");
    }
    const state = signMetaLoginState({
      provider,
      mode: q.mode,
      role: q.role,
      redirect: q.redirect,
    });
    res.json({ url: buildMetaLoginOAuthUrl(state) });
  });
}

authOAuthRouter.get("/facebook/url", rateLimit({ bucket: "oauth-start", windowSeconds: 60, max: 30 }), startMetaOAuth("facebook"));

/** Instagram Login (auth) — uses instagram.com/oauth/authorize (NOT Facebook Login). */
authOAuthRouter.get(
  "/instagram/url",
  rateLimit({ bucket: "oauth-start", windowSeconds: 60, max: 30 }),
  asyncHandler(async (req, res) => {
    if (!isInstagramStoreConfigured()) {
      if (env.NODE_ENV === "development") {
        throw ApiError.businessRule("Set META_INSTAGRAM_APP_ID and META_INSTAGRAM_APP_SECRET to enable Instagram login.");
      }
      throw ApiError.businessRule("Instagram login is not configured.");
    }
    const q = oauthStartQuery.parse(req.query);
    if (q.mode === "signup" && !q.role) {
      throw ApiError.badRequest("role is required for signup");
    }
    console.log(q.redirect)
    const state = signMetaLoginState({
      provider: "instagram",
      mode: q.mode,
      role: q.role,
      redirect: q.redirect,
    });
    res.json({ url: buildInstagramLoginOAuthUrl(state) });
  }),
);

authOAuthRouter.get(
  "/x/url",
  rateLimit({ bucket: "oauth-start", windowSeconds: 60, max: 30 }),
  asyncHandler(async (req, res) => {
    if (!isXConfigured()) {
      if (env.NODE_ENV === "development") {
        throw ApiError.businessRule("Set TWITTER_CLIENT_ID and TWITTER_CLIENT_SECRET to enable X login.");
      }
      throw ApiError.businessRule("X login is not configured.");
    }
    const q = oauthStartQuery.parse(req.query);
    if (q.mode === "signup" && !q.role) {
      throw ApiError.badRequest("role is required for signup");
    }
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const state = signXLoginState({
      mode: q.mode,
      role: q.role,
      redirect: q.redirect,
    }, codeVerifier);
    res.json({ url: buildXLoginOAuthUrl(state, codeChallenge) });
  }),
);

authOAuthRouter.get(
  "/google/url",
  rateLimit({ bucket: "oauth-start", windowSeconds: 60, max: 30 }),
  asyncHandler(async (req, res) => {
    if (!isGoogleConfigured()) {
      if (env.NODE_ENV === "development") {
        throw ApiError.businessRule("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable Google login.");
      }
      throw ApiError.businessRule("Google login is not configured.");
    }
    const q = oauthStartQuery.parse(req.query);
    if (q.mode === "signup" && !q.role) {
      throw ApiError.badRequest("role is required for signup");
    }
    const state = signGoogleLoginState({
      mode: q.mode,
      role: q.role,
      redirect: q.redirect,
    });
    res.json({ url: buildGoogleLoginOAuthUrl(state) });
  }),
);

authOAuthRouter.get(
  "/google/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const oauthError = typeof req.query.error === "string" ? req.query.error : "";

    if (oauthError) {
      res.redirect(metaLoginErrorUrl(oauthError));
      return;
    }
    if (!code || !state) {
      res.redirect(metaLoginErrorUrl("missing_code"));
      return;
    }

    try {
      const loginState = verifyGoogleLoginState(state);
      const tokens = await exchangeGoogleCode(code, googleLoginRedirectUri());
      const profile = await fetchGoogleUserInfo(tokens.access_token);

      let user = await UserModel.findOne({ googleUserId: profile.sub });
      if (!user && profile.email) {
        user = await UserModel.findOne({ email: profile.email.toLowerCase() });
        if (user && !user.googleUserId) {
          user.googleUserId = profile.sub;
          user.authProvider = "google";
          if (profile.picture && !user.avatarUrl) user.avatarUrl = profile.picture;
          await user.save();
        }
      }

      if (!user) {
        if (loginState.mode !== "signup" || !loginState.role) {
          res.redirect(metaLoginErrorUrl("no_account"));
          return;
        }
        const email = profile.email?.toLowerCase();
        if (!email) {
          res.redirect(metaLoginErrorUrl("email_required"));
          return;
        }
        const exists = await UserModel.findOne({ email }).lean();
        if (exists) {
          res.redirect(metaLoginErrorUrl("email_in_use"));
          return;
        }
        const name = profile.name?.trim() || "Google User";
        user = await UserModel.create({
          email,
          name,
          role: loginState.role,
          googleUserId: profile.sub,
          authProvider: "google",
          avatarUrl: profile.picture,
          emailVerifiedAt: profile.email_verified ? new Date() : new Date(),
        });
        if (loginState.role === "brand") {
          await BrandModel.create({ userId: user._id, name });
        } else {
          await CreatorModel.create({
            userId: user._id,
            name,
            handle: `@${email.split("@")[0]}`,
          });
        }
        await WalletModel.create({ userId: user._id });
      }

      const sessionTokens = issueTokens(user.pub_id, user.role as AppRole);
      await UserModel.updateOne(
        { _id: user._id },
        { $push: { refreshTokenIds: sessionTokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
      );

      const ticket = signOAuthExchangeTicket({
        accessToken: sessionTokens.accessToken,
        refreshToken: sessionTokens.refreshToken,
        user: toSessionUser(user),
      });
      res.redirect(metaLoginCompleteUrl(ticket));
    } catch (err) {
      console.error("Google login callback failed", {
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
        redirectUri: googleLoginRedirectUri(),
      });
      res.redirect(metaLoginErrorUrl("exchange_failed"));
    }
  }),
);

/**
 * Instagram Login (auth) callback.
 * Uses api.instagram.com for code exchange + graph.instagram.com for profile.
 * Completely separate from the Facebook Login for Business flow.
 */
authOAuthRouter.get(
  "/instagram/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const oauthError = typeof req.query.error === "string" ? req.query.error : "";

    if (oauthError) {
      res.redirect(metaLoginErrorUrl(oauthError));
      return;
    }
    if (!code || !state) {
      res.redirect(metaLoginErrorUrl("missing_code"));
      return;
    }

    try {
      const loginState = verifyMetaLoginState(state);
      const { profile } = await exchangeInstagramLoginAuthCode(code);

      if (!profile.id) throw new Error("Missing Instagram user id");

      // Look up by instagramUserId first
      let user = await UserModel.findOne({ instagramUserId: profile.id });

      if (!user) {
        // No existing user found
        if (loginState.mode !== "signup" || !loginState.role) {
          res.redirect(metaLoginErrorUrl("no_account"));
          return;
        }
        // Instagram Login does not provide email — use username as identifier
        const name = profile.username?.trim() || "Instagram User";
        const handle = profile.username ?? profile.id;
        // Generate a placeholder email from the IG user_id (user must add real email later)
        const placeholderEmail = `ig_${profile.id}@instagram.placeholder`;

        const exists = await UserModel.findOne({ email: placeholderEmail }).lean();
        if (exists) {
          res.redirect(metaLoginErrorUrl("email_in_use"));
          return;
        }

        user = await UserModel.create({
          email: placeholderEmail,
          name,
          role: loginState.role,
          instagramUserId: profile.id,
          authProvider: "instagram",
          emailVerifiedAt: new Date(),
        });
        if (loginState.role === "brand") {
          await BrandModel.create({ userId: user._id, name });
        } else {
          await CreatorModel.create({
            userId: user._id,
            name,
            handle: `@${handle}`,
          });
        }
        await WalletModel.create({ userId: user._id });
      }

      const tokens = issueTokens(user.pub_id, user.role as AppRole);
      await UserModel.updateOne(
        { _id: user._id },
        { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
      );

      const ticket = signOAuthExchangeTicket({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: toSessionUser(user),
      });
      res.redirect(metaLoginCompleteUrl(ticket));
    } catch (err) {
      console.error("Instagram login callback failed", err);
      res.redirect(metaLoginErrorUrl("exchange_failed"));
    }
  }),
);

authOAuthRouter.get(
  "/x/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const oauthError = typeof req.query.error === "string" ? req.query.error : "";

    if (oauthError) {
      res.redirect(metaLoginErrorUrl(oauthError));
      return;
    }
    if (!code || !state) {
      res.redirect(metaLoginErrorUrl("missing_code"));
      return;
    }

    try {
      const loginState = verifyXLoginState(state);
      const tokens = await exchangeXCode(code, loginState.codeVerifier);
      const profile = await fetchXUserProfile(tokens.access_token);

      if (!profile.id) throw new Error("Missing X user id");

      let user = await UserModel.findOne({ xUserId: profile.id });

      if (!user) {
        if (loginState.mode !== "signup" || !loginState.role) {
          res.redirect(metaLoginErrorUrl("no_account"));
          return;
        }
        const name = profile.name?.trim() || "X User";
        const handle = profile.username ?? profile.id;
        const placeholderEmail = `x_${profile.id}@x.placeholder`;

        const exists = await UserModel.findOne({ email: placeholderEmail }).lean();
        if (exists) {
          res.redirect(metaLoginErrorUrl("email_in_use"));
          return;
        }

        user = await UserModel.create({
          email: placeholderEmail,
          name,
          role: loginState.role,
          xUserId: profile.id,
          authProvider: "x",
          avatarUrl: profile.profile_image_url,
          emailVerifiedAt: new Date(),
        });
        if (loginState.role === "brand") {
          await BrandModel.create({ userId: user._id, name });
        } else {
          await CreatorModel.create({
            userId: user._id,
            name,
            handle: `@${handle}`,
          });
        }
        await WalletModel.create({ userId: user._id });
      }

      const sessionTokens = issueTokens(user.pub_id, user.role as AppRole);
      await UserModel.updateOne(
        { _id: user._id },
        { $push: { refreshTokenIds: sessionTokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
      );

      const ticket = signOAuthExchangeTicket({
        accessToken: sessionTokens.accessToken,
        refreshToken: sessionTokens.refreshToken,
        user: toSessionUser(user),
      });
      res.redirect(metaLoginCompleteUrl(ticket));
    } catch (err) {
      console.error("X login callback failed", err);
      res.redirect(metaLoginErrorUrl("exchange_failed"));
    }
  }),
);
authOAuthRouter.get(
  "/meta/callback",
  asyncHandler(async (req, res) => {
    console.log("[Meta OAuth Callback] Request received with query params:", {
      codeExists: typeof req.query.code === "string" && req.query.code.length > 0,
      stateExists: typeof req.query.state === "string" && req.query.state.length > 0,
      errorExists: typeof req.query.error === "string",
      codeSnippet: typeof req.query.code === "string" ? req.query.code.substring(0, 20) + "..." : "N/A",
      stateSnippet: typeof req.query.state === "string" ? (req.query.state as string).substring(0, 20) + "..." : "N/A",
      error: req.query.error ?? "none",
    });

    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const oauthError = typeof req.query.error === "string" ? req.query.error : "";

    if (oauthError) {
      console.log("[Meta OAuth Callback] OAuth error from Facebook:", oauthError);
      res.redirect(metaLoginErrorUrl(oauthError));
      return;
    }
    if (!code || !state) {
      console.log("[Meta OAuth Callback] Missing code or state, redirecting with missing_code");
      res.redirect(metaLoginErrorUrl("missing_code"));
      return;
    }

    try {
      console.log("[Meta OAuth Callback] Verifying state token...");
      const loginState = verifyMetaLoginState(state);
      console.log("[Meta OAuth Callback] State verified:", {
        provider: loginState.provider,
        mode: loginState.mode,
        role: loginState.role,
      });

      console.log("[Meta OAuth Callback] Exchanging code for tokens and fetching profile...");
      const { profile } = await exchangeMetaLoginCode(code);
      console.log("[Meta OAuth Callback] Profile fetched:", {
        id: profile.id,
        name: profile.name,
        hasEmail: !!profile.email,
        email: profile.email ? profile.email.substring(0, 3) + "***" : "N/A",
        hasPicture: !!profile.picture?.data?.url,
      });

      if (!profile.id) throw new Error("Missing Meta user id");

      console.log("[Meta OAuth Callback] Looking up user by metaUserId:", profile.id);
      let user = await UserModel.findOne({ metaUserId: profile.id });
      if (user) {
        console.log("[Meta OAuth Callback] Found existing user by metaUserId. User ID:", user._id);
      }

      if (!user && profile.email) {
        console.log("[Meta OAuth Callback] No user by metaUserId, looking up by email...");
        user = await UserModel.findOne({ email: profile.email.toLowerCase() });
        if (user && !user.metaUserId) {
          console.log("[Meta OAuth Callback] Found user by email, linking metaUserId. User ID:", user._id);
          user.metaUserId = profile.id;
          user.authProvider = loginState.provider;
          if (profile.picture?.data?.url && !user.avatarUrl) user.avatarUrl = profile.picture.data.url;
          await user.save();
        } else if (user) {
          console.log("[Meta OAuth Callback] Found user by email (already has metaUserId). User ID:", user._id);
        } else {
          console.log("[Meta OAuth Callback] No user found by email either");
        }
      }

      if (!user) {
        console.log("[Meta OAuth Callback] No existing user found. Mode:", loginState.mode, "Role:", loginState.role);
        if (loginState.mode !== "signup" || !loginState.role) {
          console.log("[Meta OAuth Callback] Not signup mode or no role, redirecting with no_account");
          res.redirect(metaLoginErrorUrl("no_account"));
          return;
        }
        const email = profile.email?.toLowerCase();
        if (!email) {
          console.log("[Meta OAuth Callback] No email in profile, redirecting with email_required");
          res.redirect(metaLoginErrorUrl("email_required"));
          return;
        }
        const exists = await UserModel.findOne({ email }).lean();
        if (exists) {
          console.log("[Meta OAuth Callback] Email already in use:", email.substring(0, 3) + "***");
          res.redirect(metaLoginErrorUrl("email_in_use"));
          return;
        }
        const name = profile.name?.trim() || "Meta User";
        console.log("[Meta OAuth Callback] Creating new user. Role:", loginState.role, "Name:", name);
        user = await UserModel.create({
          email,
          name,
          role: loginState.role,
          metaUserId: profile.id,
          authProvider: loginState.provider,
          avatarUrl: profile.picture?.data?.url,
          emailVerifiedAt: new Date(),
        });
        console.log("[Meta OAuth Callback] User created. ID:", user._id);
        if (loginState.role === "brand") {
          await BrandModel.create({ userId: user._id, name });
          console.log("[Meta OAuth Callback] Brand profile created");
        } else {
          await CreatorModel.create({
            userId: user._id,
            name,
            handle: `@${email.split("@")[0]}`,
          });
          console.log("[Meta OAuth Callback] Creator profile created");
        }
        await WalletModel.create({ userId: user._id });
        console.log("[Meta OAuth Callback] Wallet created");
      }

      console.log("[Meta OAuth Callback] Issuing session tokens for user:", user.pub_id);
      const tokens = issueTokens(user.pub_id, user.role as AppRole);
      await UserModel.updateOne(
        { _id: user._id },
        { $push: { refreshTokenIds: tokens.refreshTokenId }, $set: { lastLoginAt: new Date() } },
      );

      const ticket = signOAuthExchangeTicket({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: toSessionUser(user),
      });
      console.log("[Meta OAuth Callback] Success! Redirecting to complete URL");
      res.redirect(metaLoginCompleteUrl(ticket));
    } catch (err) {
      console.error("[Meta OAuth Callback] ERROR encountered during callback flow:", err);
      console.error("[Meta OAuth Callback] Error Stack:", (err as Error).stack);
      res.redirect(metaLoginErrorUrl("exchange_failed"));
    }
  }),
);

authOAuthRouter.post(
  "/exchange",
  rateLimit({ bucket: "oauth-exchange", windowSeconds: 60, max: 30 }),
  validate({ body: z.object({ ticket: z.string().min(10) }) }),
  asyncHandler(async (req, res) => {
    const { ticket } = req.body as { ticket: string };
    const session = verifyOAuthExchangeTicket(ticket);
    res.json(session);
  }),
);

/** Meta signed_request (Facebook + Instagram apps). Tries both app secrets. */
function parseSignedRequest(signedRequest: string) {
  const [encodedSig, payload] = signedRequest.split(".", 2);
  if (!encodedSig || !payload) return null;

  const secrets = [env.META_APP_SECRET, env.META_INSTAGRAM_APP_SECRET].filter(
    (s): s is string => typeof s === "string" && s.length > 0,
  );
  if (!secrets.length) return null;

  const normalizedPayload = payload;
  const sig = encodedSig.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  for (const secret of secrets) {
    const expected = createHmac("sha256", secret)
      .update(normalizedPayload)
      .digest("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    if (expected !== sig) continue;
    try {
      const json = Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
      return JSON.parse(json) as { user_id?: string; algorithm?: string };
    } catch {
      return null;
    }
  }
  return null;
}

authOAuthRouter.post(
  "/meta/data-deletion",
  asyncHandler(async (req, res) => {
    const signedRequest = typeof req.body?.signed_request === "string" ? req.body.signed_request : "";
    if (!signedRequest) {
      res.status(400).json({ error: "signed_request required" });
      return;
    }
    const parsed = parseSignedRequest(signedRequest);
    if (!parsed?.user_id) {
      res.status(400).json({ error: "invalid signed_request" });
      return;
    }
    const result = await deauthorizeMetaUserByProviderId(parsed.user_id);
    const confirmationCode = newId("del");
    const statusUrl = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/privacy#data-deletion`;
    res.json({
      url: statusUrl,
      confirmation_code: confirmationCode,
      deleted: result.found,
    });
  }),
);

/**
 * Meta deauthorize callback (Facebook + Instagram).
 * Fired when a user removes the app — revoke tokens / disconnect Meta accounts.
 * Configure in Meta Developer Console → App settings → Deauthorize Callback URL.
 */
authOAuthRouter.post(
  "/meta/deauthorize",
  asyncHandler(async (req, res) => {
    const signedRequest = typeof req.body?.signed_request === "string" ? req.body.signed_request : "";
    if (!signedRequest) {
      res.status(400).json({ error: "signed_request required" });
      return;
    }
    const parsed = parseSignedRequest(signedRequest);
    if (!parsed?.user_id) {
      res.status(400).json({ error: "invalid signed_request" });
      return;
    }
    const result = await deauthorizeMetaUserByProviderId(parsed.user_id);
    console.info("Meta deauthorize processed", {
      providerUserId: parsed.user_id,
      found: result.found,
      userId: result.found ? result.userId : undefined,
      revokedAccounts: result.found ? result.revokedAccounts : 0,
    });
    // Meta expects HTTP 200; body is optional.
    res.status(200).json({ ok: true, found: result.found });
  }),
);

/** Dev-only placeholder for other providers until configured. */
authOAuthRouter.post(
  "/:provider",
  rateLimit({ bucket: "oauth-dev", windowSeconds: 60, max: 20 }),
  validate({
    body: z.object({
      code: z.string().min(1),
      role: z.enum(["brand", "creator"]).optional(),
    }),
    params: z.object({ provider: z.enum(["google", "apple", "facebook", "instagram"]) }),
  }),
  asyncHandler(async (req, res) => {
    const { provider } = req.params as { provider: string };
    if ((provider === "facebook" || provider === "instagram") && isMetaAppConfigured()) {
      throw ApiError.badRequest("Use GET /auth/oauth/facebook/url or /auth/oauth/instagram/url for Meta login.");
    }
    if (provider === "google" && isGoogleConfigured()) {
      throw ApiError.badRequest("Use GET /auth/oauth/google/url for Google login.");
    }
    if (env.NODE_ENV !== "development" || req.body.code !== "dev-placeholder") {
      throw ApiError.businessRule(`${provider} OAuth is not configured.`);
    }
    throw ApiError.businessRule(`${provider} dev OAuth placeholder is disabled — configure provider credentials.`);
  }),
);
