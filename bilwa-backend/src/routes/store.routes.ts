import { createHash } from "node:crypto";
import { Router } from "express";
import { Types } from "mongoose";

function sendCachedJsonResponse(req: any, res: any, data: unknown) {
  const jsonStr = JSON.stringify(data);
  const etag = `W/"${createHash("sha1").update(jsonStr).digest("hex")}"`;
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
  res.setHeader("ETag", etag);
  if (req.headers["if-none-match"] === etag) {
    res.status(304).end();
    return;
  }
  res.setHeader("Content-Type", "application/json");
  res.send(jsonStr);
}
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  BrandModel,
  CreatorModel,
  env,
  IgAutoReplyRuleModel,
  lockStoreBookingEscrow,
  optionalAuth,
  PaymentCheckoutModel,
  purchaseStoreProduct,
  purchaseStoreCart,
  productInStock,
  ShopperAddressModel,
  UserModel,
  refundStoreBookingEscrow,
  refundStoreOrderEscrow,
  releaseStoreBookingEscrow,
  releaseStoreOrderEscrow,
  requireAuth,
  ShortLinkModel,
  StoreAiInsightModel,
  StoreBookingModel,
  StoreDmFunnelModel,
  StoreLeadModel,
  StoreMiniAppModel,
  StoreMiniAppResponseModel,
  StoreOrderModel,
  StorePageModel,
  StoreProductModel,
  StoreVisitModel,
  buildPaginationMeta,
  paginationQuerySchema,
  serializeMediaFields,
  serializeMediaFieldsList,
  normalizeMediaForStorage,
  serializeMediaValue,
  storedMediaInputSchema,
  validate,
} from "../lib/index.js";
import { notifyUser } from "../lib/email/notifyUser.js";
import { createStripeCheckoutSession, isStripeLive } from "../lib/psp/stripe.js";
import { completePaymentCheckout } from "../lib/psp/complete-checkout.js";
import { assertNotBlocklisted } from "../lib/trust/blocklist.js";
import {
  STORE_BUTTON_STYLES,
  STORE_FONTS,
  STORE_KINDS,
  STORE_LINK_TYPES,
  STORE_SELLING_MODES,
  STORE_THEMES,
} from "../lib/models/store-page.model.js";
import { STORE_PRODUCT_TYPES } from "../lib/models/store-product.model.js";
import { STORE_FULFILLMENT_STATUSES, STORE_ORDER_STATUSES } from "../lib/models/store-order.model.js";
import { STORE_BOOKING_STATUSES } from "../lib/models/store-booking.model.js";
import {
  aggregateHeatmap,
  deviceFromRequest,
  geoFromRequest,
  recordStoreHeatmap,
} from "../lib/store/heatmap.js";
import { IG_MATCH_TYPES } from "../lib/models/ig-autoreply-rule.model.js";
import { STORE_MINI_APP_TYPES } from "../lib/models/store-mini-app.model.js";
import { resolveMiniAppOptions } from "../lib/store/miniAppDefaults.js";
import { normalizeStoredProductColors, sanitizeProductColors } from "../lib/store/productColors.js";
import { normalizeMiniAppSettings, serializeMiniApp, serializeMiniApps, findStoreMiniAppByClientId } from "../lib/store/miniAppSettings.js";
import { generateStoreAiAdvisor } from "../lib/store/aiAdvisor.js";
import {
  assertStoreSlugAvailable,
  checkStoreSlugAvailability,
  markStoreSlugTaken,
  syncStoreSlugRegistry,
  uniqueStoreSlug,
} from "../lib/store/storeSlugRegistry.js";
import { resolveStoreSocialFollowerStats, invalidateStoreSocialFollowerStatsCache, applySocialPatch } from "../lib/store/socialFollowerStats.js";
import {
  addShoutComment,
  enrichShoutLink,
  getShoutLikeStates,
  listShoutComments,
  mergeShoutLinkOnSave,
  recordShoutReshare,
  recordShoutShare,
  recordShoutView,
  resolveStoreShout,
  toggleShoutLike,
} from "../lib/store/shoutEngagement.js";
import {
  buildMiniAppAnalytics,
  enforceMiniAppAntiAbuse,
  exportMiniAppEmails,
  listMiniAppEmails,
  miniAppCollectsEmail,
  recordMiniAppResponse,
  resolveResponseKind,
  serializeResponse,
  visitorContextFromRequest,
} from "../lib/store/miniAppResponses.js";
import { collectStoreTip, isTipCollectorType, parseTipCollectorSettings } from "../lib/wallet/storeTip.js";
import {
  activateLinkmeSubscription,
  ensureLinkmeSubscription,
  getLinkmeSubscriptionForStore,
  hasLinkmeAccess,
  resolveOwnerCountry,
  serializeLinkmeSubscription,
} from "../lib/linkme/subscription.js";
import { resolveLinkmePriceForOwner } from "../lib/linkme/pricing.js";
import { createRazorpayMonthlyPlan, createRazorpaySubscription, isRazorpayLive, verifyRazorpaySignature } from "../lib/psp/razorpay.js";
import { toInrPaise } from "../lib/fx/currencybeacon.js";
import {
  buildInstagramOAuthUrl,
  ensureInstagramWebhookSubscription,
  exchangeInstagramOAuthCode,
  fetchInstagramAccountInsights,
  fetchInstagramCreatorProfile,
  fetchInstagramLoginAnalytics,
  fetchInstagramLoginProfile,
  fetchInstagramManagedAccountAnalytics,
  fetchInstagramMedia,
  fetchInstagramMediaInsights,
  getLongLivedInstagramToken,
  isMetaAppConfigured,
  isInstagramStoreConfigured,
  isMetaEnvConnectionConfigured,
  isMetaLive,
  sendInstagramDirectMessage,
  sendPrivateReplyToComment,
  sendPublicReplyToComment,
  signInstagramOAuthState,
  verifyInstagramOAuthState,
  buildCreatorInstagramOAuthUrl,
} from "../lib/integrations/meta/graph.js";
import {
  connectInstagramLoginForUser,
  serializeInstagramConnection,
  upsertEnvConnectionForUser,
} from "../lib/integrations/meta/automation.js";
import { purgeInstagramUserData } from "../lib/integrations/meta/dataDeletion.js";
import { InstagramConnectionModel } from "../lib/models/instagram-connection.model.js";
import { InstagramProcessedEventModel } from "../lib/models/instagram-processed-event.model.js";
import { twitchProvider } from "../lib/integrations/twitch/twitchProvider.js";

export const storeRouter = Router();

const TwitchLookupSchema = z.object({
  username: z.string().min(1).max(200),
});

/**
 * Public Twitch account lookup for Store users (using Client Credentials flow).
 * Returns Twitch profile, total followers, live stream status, recent videos, and top clips.
 */
storeRouter.post(
  "/store/twitch/lookup",
  asyncHandler(async (req, res) => {
    const parsed = TwitchLookupSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest("Invalid username provided");
    }
    if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
      throw ApiError.businessRule("Twitch credentials not configured on backend");
    }
    const analytics = await twitchProvider.getAnalytics(parsed.data.username);
    if (!analytics) {
      throw ApiError.notFound("Twitch account not found");
    }
    res.json(analytics);
  }),
);

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const todayUTC = () => new Date().toISOString().slice(0, 10);

async function uniqueSlug(base: string, excludeUserId?: Types.ObjectId) {
  return uniqueStoreSlug(base, excludeUserId);
}

async function resolveOwner(userId: Types.ObjectId, role: string) {
  if (role === "brand") {
    const brand = await BrandModel.findOne({ userId }).lean();
    return { ownerType: "brand" as const, name: brand?.name ?? "My store", base: brand?.name ?? "store", avatar: brand?.logoUrl };
  }
  const creator = await CreatorModel.findOne({ userId }).lean();
  return {
    ownerType: "creator" as const,
    name: creator?.name ?? "My store",
    base: creator?.handle ?? creator?.name ?? "store",
    avatar: creator?.img,
  };
}

/** Avatar comes from the owner profile (creator.img / brand.logoUrl), not storepages.avatarUrl. */
async function resolveStoreAvatarUrl(store: { userId: Types.ObjectId; ownerType: string }) {
  if (store.ownerType === "brand") {
    const brand = await BrandModel.findOne({ userId: store.userId }).select("logoUrl").lean();
    return serializeMediaValue(brand?.logoUrl ?? undefined) ?? undefined;
  }
  const creator = await CreatorModel.findOne({ userId: store.userId }).select("img").lean();
  return serializeMediaValue(creator?.img ?? undefined) ?? undefined;
}

async function setStoreProfileAvatar(store: { userId: Types.ObjectId; ownerType: string }, avatarUrl?: string) {
  const value = avatarUrl ? normalizeMediaForStorage(avatarUrl) : undefined;
  if (store.ownerType === "brand") {
    await BrandModel.updateOne({ userId: store.userId }, { $set: { logoUrl: value } });
    return;
  }
  await CreatorModel.updateOne({ userId: store.userId }, { $set: { img: value } });
}

async function resolveStoreVerified(store: { _id: Types.ObjectId; userId: Types.ObjectId; ownerType: string }) {
  if (store.ownerType === "brand") {
    const brand = await BrandModel.findOne({ userId: store.userId }).select("verified").lean();
    if (brand?.verified) return true;
  } else {
    const creator = await CreatorModel.findOne({ userId: store.userId }).select("verified").lean();
    if (creator?.verified) return true;
  }
  const sub = await getLinkmeSubscriptionForStore(store._id);
  return sub ? hasLinkmeAccess(sub) : false;
}

async function serializeStoreWithProfileAvatar(store: Record<string, unknown>) {
  const avatarUrl = await resolveStoreAvatarUrl(store as { userId: Types.ObjectId; ownerType: string });
  const serialized = serializeMediaFields(store);
  const links = Array.isArray(serialized.links)
    ? serialized.links.map((link) =>
        typeof link === "object" && link
          ? serializeMediaFields(link as Record<string, unknown>)
          : link,
      )
    : serialized.links;
  return { ...serialized, avatarUrl, links };
}

async function getOrCreateStore(userId: Types.ObjectId, role: string) {
  const existing = await StorePageModel.findOne({ userId });
  if (existing) return existing;
  const owner = await resolveOwner(userId, role);
  const slug = await uniqueSlug(owner.base, userId);
  const store = await StorePageModel.create({
    userId,
    ownerType: owner.ownerType,
    slug,
    title: owner.name,
  });
  await markStoreSlugTaken(slug);
  if (role === "brand" || role === "creator") {
    await ensureLinkmeSubscription({ storeId: store._id, userId, role });
  }
  return store;
}

/* ----------------------------- Owner: page ----------------------------- */

storeRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    
    let linkmeSubscription;
    if (req.user!.role === "brand" || req.user!.role === "creator") {
      const sub = await ensureLinkmeSubscription({
        storeId: store._id,
        userId: req.authUserId!,
        role: req.user!.role,
      });
      linkmeSubscription = serializeLinkmeSubscription(sub);

      if (store.published && !hasLinkmeAccess(sub)) {
        store.published = false;
        await store.save();
      }
    }
    
    const serialized = await serializeStoreWithProfileAvatar(store.toObject());
    res.json({ ...serialized, linkmeSubscription });
  }),
);

const linkSchema = z.object({
  id: z.string().optional(),
  label: z.string().min(1).max(120),
  url: z.string().min(1).max(2000),
  coverImageUrl: storedMediaInputSchema.optional(),
  type: z.enum(STORE_LINK_TYPES).optional(),
  icon: z.string().max(40).optional(),
  socialLinkKind: z.enum(["profile", "content"]).optional(),
  contentDisplayMode: z.enum(["cover", "embed"]).optional(),
  active: z.boolean().optional(),
  exclusive: z.boolean().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  postedAt: z.string().datetime().optional(),
  shoutMediaUrls: z.array(storedMediaInputSchema).max(10).optional(),
});

const storeSocialSchema = z.object({
  instagram: z.string().max(200).optional(),
  tiktok: z.string().max(200).optional(),
  youtube: z.string().max(200).optional(),
  x: z.string().max(200).optional(),
  facebook: z.string().max(200).optional(),
  threads: z.string().max(200).optional(),
  snapchat: z.string().max(200).optional(),
  linkedin: z.string().max(200).optional(),
  pinterest: z.string().max(200).optional(),
  discord: z.string().max(200).optional(),
  telegram: z.string().max(200).optional(),
  whatsapp: z.string().max(200).optional(),
  spotify: z.string().max(200).optional(),
  twitch: z.string().max(200).optional(),
  onlyfans: z.string().max(200).optional(),
  website: z.string().max(200).optional(),
});

const updateStoreBody = z.object({
  title: z.string().min(1).max(120).optional(),
  headline: z.string().max(200).optional(),
  bio: z.string().max(2000).optional(),
  avatarUrl: storedMediaInputSchema.optional(),
  slug: z.string().min(2).max(40).optional(),
  storeKind: z.enum(STORE_KINDS).optional(),
  published: z.boolean().optional(),
  theme: z
    .object({
      preset: z.enum(STORE_THEMES).optional(),
      accentColor: z.string().max(20).optional(),
      buttonStyle: z.enum(STORE_BUTTON_STYLES).optional(),
      font: z.enum(STORE_FONTS).optional(),
    })
    .optional(),
  social: storeSocialSchema.optional(),
  leadCapture: z
    .object({
      enabled: z.boolean().optional(),
      title: z.string().max(160).optional(),
      description: z.string().max(500).optional(),
      collectName: z.boolean().optional(),
      collectPhone: z.boolean().optional(),
      buttonLabel: z.string().max(60).optional(),
    })
    .optional(),
  booking: z
    .object({
      enabled: z.boolean().optional(),
      title: z.string().max(160).optional(),
      description: z.string().max(500).optional(),
      services: z
        .array(
          z.object({
            id: z.string().optional(),
            title: z.string().min(1).max(120),
            durationMin: z.number().int().min(5).max(1440).optional(),
            priceUSD: z.number().min(0).optional(),
            active: z.boolean().optional(),
          }),
        )
        .max(30)
        .optional(),
    })
    .optional(),
  links: z.array(linkSchema).max(100).optional(),
  productCategories: z.array(z.string().max(80)).max(80).optional(),
  sellingScope: z
    .object({
      mode: z.enum(STORE_SELLING_MODES).optional(),
      countries: z.array(z.string().max(80)).max(250).optional(),
    })
    .optional(),
});

storeRouter.get(
  "/me/slug/check",
  requireAuth,
  validate({ query: z.object({ slug: z.string().min(1).max(60) }) }),
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const { slug } = req.query as { slug: string };
    const result = await checkStoreSlugAvailability(slug, {
      excludeUserId: req.authUserId!,
      currentSlug: store.slug,
    });
    res.json(result);
  }),
);

storeRouter.patch(
  "/me",
  requireAuth,
  validate({ body: updateStoreBody }),
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const body = req.body as z.infer<typeof updateStoreBody>;
    let slugSync: { from: string; to: string } | null = null;

    if (body.slug && body.slug !== store.slug) {
      const wanted = await assertStoreSlugAvailable(body.slug, {
        excludeUserId: req.authUserId!,
        currentSlug: store.slug,
      });
      slugSync = { from: store.slug, to: wanted };
      store.slug = wanted;
    }
    if (body.title !== undefined) store.title = body.title;
    if (body.storeKind !== undefined) store.storeKind = body.storeKind;
    if (body.headline !== undefined) store.headline = body.headline;
    if (body.bio !== undefined) store.bio = body.bio;
    if (body.avatarUrl !== undefined) await setStoreProfileAvatar(store, body.avatarUrl || undefined);
    if (body.published !== undefined) {
      if (body.published) {
        const sub = await getLinkmeSubscriptionForStore(store._id);
        if (sub && !hasLinkmeAccess(sub)) {
          throw ApiError.businessRule(
            "Your Bilva free trial has ended. Subscribe to publish your store.",
          );
        }
      }
      store.published = body.published;
    }
    if (body.theme) store.set("theme", { ...store.theme, ...body.theme });
    if (body.social) {
      const previousSocial = {
        ...((store.social as Record<string, string | undefined> | undefined) ?? {}),
      };
      const nextSocial = applySocialPatch(previousSocial, body.social as Record<string, string | undefined>);
      store.set("social", nextSocial);
      await invalidateStoreSocialFollowerStatsCache(previousSocial);
      await invalidateStoreSocialFollowerStatsCache(nextSocial);
    }
    if (body.leadCapture) store.set("leadCapture", { ...store.leadCapture, ...body.leadCapture });
    if (body.booking) store.set("booking", { ...store.booking, ...body.booking });
    if (body.links) {
      const existingById = new Map(
        (store.links ?? []).map((l) => [l.id, l as unknown as Record<string, unknown>]),
      );
      store.set(
        "links",
        body.links.map((l) => {
          const prev = l.id ? existingById.get(l.id) : undefined;
          const merged = mergeShoutLinkOnSave(l as Record<string, unknown>, prev);
          return {
            ...merged,
            startsAt: l.startsAt ? new Date(l.startsAt) : undefined,
            endsAt: l.endsAt ? new Date(l.endsAt) : undefined,
          };
        }),
      );
    }
    if (body.productCategories) {
      store.set(
        "productCategories",
        [...new Set(body.productCategories.map((c) => c.trim()).filter(Boolean))].slice(0, 80),
      );
    }
    if (body.sellingScope) {
      const current = store.sellingScope ?? { mode: "self", countries: [] };
      const mode = body.sellingScope.mode ?? current.mode ?? "self";
      let countries =
        body.sellingScope.countries !== undefined
          ? [...new Set(body.sellingScope.countries.map((c) => c.trim()).filter(Boolean))].slice(0, 250)
          : current.countries ?? [];
      // Only single/multi keep an explicit country list.
      if (mode === "all" || mode === "self") countries = [];
      if (mode === "single") countries = countries.slice(0, 1);
      store.set("sellingScope", { mode, countries });
    }
    await store.save();
    if (slugSync) await syncStoreSlugRegistry(slugSync.from, slugSync.to);
    res.json(await serializeStoreWithProfileAvatar(store.toObject()));
  }),
);

storeRouter.post(
  "/me/social-stats",
  requireAuth,
  validate({ body: z.object({ social: storeSocialSchema }) }),
  asyncHandler(async (req, res) => {
    const social = applySocialPatch({}, req.body.social as Record<string, string | undefined>);
    const stats = await resolveStoreSocialFollowerStats(social);
    res.json(stats);
  }),
);

/* ----------------------- Linkme subscription billing ----------------------- */

storeRouter.get(
  "/me/linkme-subscription",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user!.role !== "brand" && req.user!.role !== "creator") {
      throw ApiError.forbidden("Bilva subscription is for store owners only");
    }
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const sub = await ensureLinkmeSubscription({
      storeId: store._id,
      userId: req.authUserId!,
      role: req.user!.role,
    });
    const ownerCountry = await resolveOwnerCountry(req.authUserId!, req.user!.role);
    const pricing = await resolveLinkmePriceForOwner(ownerCountry);
    res.json({
      subscription: serializeLinkmeSubscription(sub),
      pricing: {
        trialDays: pricing.config.trialDays,
        defaultMonthlyUSD: pricing.config.defaultMonthlyUSD,
        yourMonthlyUSD: pricing.monthlyUSD,
        billingCountry: pricing.countryLabel,
      },
    });
  }),
);

storeRouter.post(
  "/me/linkme-subscription/checkout",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user!.role !== "brand" && req.user!.role !== "creator") {
      throw ApiError.forbidden("Bilva subscription is for store owners only");
    }
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const sub = await ensureLinkmeSubscription({
      storeId: store._id,
      userId: req.authUserId!,
      role: req.user!.role,
    });
    const ownerCountry = await resolveOwnerCountry(req.authUserId!, req.user!.role);
    const { monthlyUSD, countryLabel, razorpayPlanId } = await resolveLinkmePriceForOwner(ownerCountry);

    sub.billingCountry = countryLabel;
    sub.monthlyUSD = monthlyUSD;
    sub.razorpayPlanId = razorpayPlanId;
    await sub.save();

    const user = await UserModel.findOne({ pub_id: req.user!.sub }).lean();
    if (!user) throw ApiError.notFound();

    if (!isRazorpayLive()) {
      if (env.NODE_ENV === "production") {
        throw ApiError.businessRule("Subscription billing is not configured yet.");
      }
      sub.status = "active";
      sub.currentPeriodEnd = new Date(Date.now() + 30 * 86_400_000);
      await sub.save();
      return res.json({
        mode: "demo",
        subscription: serializeLinkmeSubscription(sub),
      });
    }

    const fx = await toInrPaise("USD", monthlyUSD);
    let planId =
      razorpayPlanId && razorpayPlanId !== "default_plan" ? razorpayPlanId : undefined;

    // Live FX → INR plan when no fixed Razorpay plan is configured for this price tier.
    if (!planId) {
      const plan = await createRazorpayMonthlyPlan({
        name: `Bilva Pro ($${monthlyUSD}/mo)`,
        amountPaise: fx.paise,
        description: `USD→INR @ ${fx.rate.toFixed(4)} (${fx.source})`,
      });
      planId = plan.planId;
      sub.razorpayPlanId = planId;
      await sub.save();
    }

    const session = await createRazorpaySubscription({
      planId,
      totalCount: 120, // max billing cycles (e.g. 10 years)
      notes: {
        type: "linkme_subscription",
        storeId: String(store._id),
        userId: String(user._id),
        subscriptionId: String(sub._id),
        monthlyUSD: String(monthlyUSD),
        amountINR: String(fx.inr),
        fxRate: String(fx.rate),
        fxSource: fx.source,
      },
    });

    res.json({
      mode: "razorpay",
      subscriptionId: session.subscriptionId,
      shortUrl: session.shortUrl,
      amountINR: fx.inr,
      fxRate: fx.rate,
      fxSource: fx.source,
    });
  }),
);

/* --------------------------- Owner: products --------------------------- */

const lessonSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(200),
  content: z.string().max(8000).optional(),
  videoUrl: z.string().max(2000).optional(),
  durationMin: z.number().min(0).optional(),
});

const productColorInput = z.union([
  z.string().max(40),
  z.object({
    name: z.string().min(1).max(40),
    hex: z
      .string()
      .regex(/^#?[0-9A-Fa-f]{6}$/)
      .optional(),
  }),
]);

const productBody = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(4000).optional(),
  category: z.string().max(80).optional(),
  type: z.enum(STORE_PRODUCT_TYPES).optional(),
  priceUSD: z.number().min(0),
  coverImageUrl: storedMediaInputSchema.optional(),
  fileUrl: storedMediaInputSchema.optional(),
  fileName: z.string().max(200).optional(),
  externalUrl: z.string().url().optional().or(z.literal("")),
  lessons: z.array(lessonSchema).max(100).optional(),
  colors: z.array(productColorInput).max(40).optional(),
  sizes: z.array(z.string().max(40)).max(40).optional(),
  published: z.boolean().optional(),
  trackInventory: z.boolean().optional(),
  inventoryQty: z.number().int().min(0).optional(),
});

const sanitizeOptionList = (list?: string[]) =>
  list ? [...new Set(list.map((v) => v.trim()).filter(Boolean))].slice(0, 40) : undefined;

function serializeStoreProduct<T extends Record<string, unknown>>(p: T) {
  const base = serializeMediaFields(p) as T;
  if (p.type === "physical" && p.colors !== undefined) {
    return { ...base, colors: normalizeStoredProductColors(p.colors) };
  }
  return base;
}

storeRouter.get(
  "/me/products",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const data = await StoreProductModel.find({ storeId: store._id }).sort({ createdAt: -1 }).lean();
    res.json({ data: serializeMediaFieldsList(data).map((p) => serializeStoreProduct(p)) });
  }),
);

storeRouter.post(
  "/me/products",
  requireAuth,
  validate({ body: productBody }),
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const body = req.body as z.infer<typeof productBody>;
    const type = body.type ?? "digital";
    if (type === "digital" && !body.fileUrl) {
      throw ApiError.businessRule("Upload a file for digital products");
    }
    if (type === "external" && !body.externalUrl) {
      throw ApiError.businessRule("Add an external URL for this product");
    }
    if (type === "course" && !(body.lessons && body.lessons.length)) {
      throw ApiError.businessRule("Add at least one lesson for a course");
    }
    const trackInventory =
      body.trackInventory ?? (type === "physical" || type === "menu_item" || type === "service");
    const doc = await StoreProductModel.create({
      userId: req.authUserId!,
      storeId: store._id,
      title: body.title,
      description: body.description,
      category: body.category?.trim() || undefined,
      type,
      priceUSD: body.priceUSD,
      coverImageUrl: body.coverImageUrl || undefined,
      fileUrl: body.fileUrl || undefined,
      fileName: body.fileName,
      externalUrl: body.externalUrl || undefined,
      lessons: body.lessons ?? [],
      colors: type === "physical" ? sanitizeProductColors(body.colors) ?? [] : [],
      sizes: type === "physical" ? sanitizeOptionList(body.sizes) ?? [] : [],
      published: body.published ?? false,
      trackInventory,
      inventoryQty: body.inventoryQty ?? (trackInventory ? 0 : 0),
    });
    res.status(201).json(serializeStoreProduct(doc.toObject()));
  }),
);

storeRouter.patch(
  "/me/products/:id",
  requireAuth,
  validate({ body: productBody.partial() }),
  asyncHandler(async (req, res) => {
    const product = await StoreProductModel.findOne({ pub_id: req.params.id });
    if (!product || !product.userId.equals(req.authUserId!)) throw ApiError.notFound();
    const body = req.body as Partial<z.infer<typeof productBody>>;
    Object.assign(product, {
      ...body,
      coverImageUrl: body.coverImageUrl === "" ? undefined : body.coverImageUrl ?? product.coverImageUrl,
      fileUrl: body.fileUrl === "" ? undefined : body.fileUrl ?? product.fileUrl,
      externalUrl: body.externalUrl === "" ? undefined : body.externalUrl ?? product.externalUrl,
      colors: body.colors !== undefined ? sanitizeProductColors(body.colors) ?? [] : product.colors,
      sizes: body.sizes !== undefined ? sanitizeOptionList(body.sizes) ?? [] : product.sizes,
    });
    if (product.type !== "physical") {
      product.set("colors", []);
      product.sizes = [];
    }
    await product.save();
    res.json(serializeStoreProduct(product.toObject()));
  }),
);

storeRouter.delete(
  "/me/products/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const product = await StoreProductModel.findOne({ pub_id: req.params.id });
    if (!product || !product.userId.equals(req.authUserId!)) throw ApiError.notFound();
    await StoreProductModel.deleteOne({ _id: product._id });
    res.json({ ok: true });
  }),
);

/* --------------------------- Owner: analytics -------------------------- */

storeRouter.get(
  "/me/analytics",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const since = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [visits, products, salesCount] = await Promise.all([
      StoreVisitModel.find({ storeId: store._id, date: { $gte: since } }).sort({ date: 1 }).lean(),
      StoreProductModel.find({ storeId: store._id }).sort({ salesCount: -1 }).lean(),
      StoreOrderModel.countDocuments({ storeId: store._id, status: "paid" }),
    ]);
    const topLinks = [...(store.links ?? [])]
      .sort((a, b) => (b.clicks ?? 0) - (a.clicks ?? 0))
      .slice(0, 8)
      .map((l) => ({ id: l.id, label: l.label, clicks: l.clicks ?? 0 }));
    const revenueUSD = products.reduce((sum, p) => sum + (p.revenueUSD ?? 0), 0);
    const heatmap = await aggregateHeatmap(store._id, since);
    res.json({
      stats: store.stats,
      revenueUSD,
      salesCount,
      daily: visits.map((v) => ({ date: v.date, views: v.views, clicks: v.clicks })),
      topLinks,
      topProducts: products
        .slice(0, 8)
        .map((p) => ({ id: p.pub_id, title: p.title, salesCount: p.salesCount ?? 0, revenueUSD: p.revenueUSD ?? 0 })),
      heatmap,
    });
  }),
);

/* ------------------------- Owner: AI advisor -------------------------- */

storeRouter.get(
  "/me/ai-advisor",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const latest = await StoreAiInsightModel.findOne({ storeId: store._id }).sort({ generatedAt: -1 }).lean();
    const freshForMs = 60 * 60 * 1000;
    const isFresh = latest?.generatedAt
      ? Date.now() - new Date(latest.generatedAt).getTime() < freshForMs
      : false;
    if (!isFresh) {
      // Lazy hourly refresh based on latest Linkme/store signals.
      await generateStoreAiAdvisor(store as typeof store & { _id: Types.ObjectId });
    }
    const data = await StoreAiInsightModel.find({ storeId: store._id }).sort({ generatedAt: -1 }).limit(12).lean();
    res.json({ data });
  }),
);

storeRouter.post(
  "/me/ai-advisor/generate",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const insight = await generateStoreAiAdvisor(store as typeof store & { _id: Types.ObjectId });
    res.status(201).json(insight);
  }),
);

/* --------------------------- Owner: mini apps -------------------------- */

const miniAppBody = z.object({
  type: z.enum(STORE_MINI_APP_TYPES),
  title: z.string().min(1).max(160),
  description: z.string().max(1000).optional(),
  active: z.boolean().optional(),
  order: z.number().int().optional(),
  options: z
    .array(
      z.object({
        id: z.string().optional(),
        label: z.string().min(1).max(160),
        correct: z.boolean().optional(),
      }),
    )
    .optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});

storeRouter.get(
  "/me/mini-apps",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const data = await StoreMiniAppModel.find({ storeId: store._id }).sort({ order: 1, createdAt: -1 }).lean();
    res.json({ data: serializeMiniApps(data) });
  }),
);

storeRouter.post(
  "/me/mini-apps",
  requireAuth,
  validate({ body: miniAppBody }),
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const body = req.body as z.infer<typeof miniAppBody>;
    const settings = normalizeMiniAppSettings(
      body.type,
      (isTipCollectorType(body.type)
        ? parseTipCollectorSettings((body.settings ?? {}) as Record<string, unknown>)
        : body.settings) as Record<string, unknown> | undefined,
    );

    const doc = await StoreMiniAppModel.create({
      ...body,
      options: resolveMiniAppOptions(body.type, body.options),
      settings,
      storeId: store._id,
      userId: req.authUserId!,
      active: body.active ?? true,
    });
    res.status(201).json(serializeMiniApp(doc.toObject()));
  }),
);

storeRouter.patch(
  "/me/mini-apps/:id",
  requireAuth,
  validate({ body: miniAppBody.partial() }),
  asyncHandler(async (req, res) => {
    const app = await StoreMiniAppModel.findOne({ pub_id: req.params.id });
    if (!app || !app.userId.equals(req.authUserId!)) throw ApiError.notFound();
    const body = req.body as Partial<z.infer<typeof miniAppBody>>;
    if (body.settings !== undefined) {
      body.settings = normalizeMiniAppSettings(
        app.type,
        (isTipCollectorType(app.type)
          ? parseTipCollectorSettings(body.settings as Record<string, unknown>)
          : body.settings) as Record<string, unknown>,
      );
    }
    Object.assign(app, body);
    await app.save();
    res.json(serializeMiniApp(app.toObject()));
  }),
);

storeRouter.delete(
  "/me/mini-apps/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const app = await StoreMiniAppModel.findOne({ pub_id: req.params.id });
    if (!app || !app.userId.equals(req.authUserId!)) throw ApiError.notFound();
    await Promise.all([
      StoreMiniAppModel.deleteOne({ _id: app._id }),
      StoreMiniAppResponseModel.deleteMany({ miniAppId: app._id }),
    ]);
    res.json({ ok: true });
  }),
);

storeRouter.get(
  "/me/mini-apps/:id/analytics",
  requireAuth,
  asyncHandler(async (req, res) => {
    const app = await StoreMiniAppModel.findOne({ pub_id: req.params.id }).lean();
    if (!app || !app.userId.equals(req.authUserId!)) throw ApiError.notFound();
    const analytics = await buildMiniAppAnalytics(app);
    res.json({ analytics });
  }),
);

storeRouter.get(
  "/me/mini-apps/:id/responses",
  requireAuth,
  asyncHandler(async (req, res) => {
    const app = await StoreMiniAppModel.findOne({ pub_id: req.params.id }).lean();
    if (!app || !app.userId.equals(req.authUserId!)) throw ApiError.notFound();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const rows = await StoreMiniAppResponseModel.find({ miniAppId: app._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json({ data: rows.map(serializeResponse), total: rows.length });
  }),
);

storeRouter.get(
  "/me/mini-apps/:id/emails",
  requireAuth,
  asyncHandler(async (req, res) => {
    const app = await StoreMiniAppModel.findOne({ pub_id: req.params.id }).lean();
    if (!app || !app.userId.equals(req.authUserId!)) throw ApiError.notFound();
    if (!miniAppCollectsEmail(app.type)) {
      res.json({ data: [], page: 1, pageSize: 20, total: 0, totalPages: 1, collectsEmail: false });
      return;
    }
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 15;
    const result = await listMiniAppEmails({ miniAppId: app._id, page, pageSize });
    res.json({ ...result, collectsEmail: true });
  }),
);

storeRouter.get(
  "/me/mini-apps/:id/emails/export",
  requireAuth,
  asyncHandler(async (req, res) => {
    const app = await StoreMiniAppModel.findOne({ pub_id: req.params.id }).lean();
    if (!app || !app.userId.equals(req.authUserId!)) throw ApiError.notFound();
    if (!miniAppCollectsEmail(app.type)) throw ApiError.badRequest("This mini app does not collect emails");
    const data = await exportMiniAppEmails(app._id);
    res.json({ data, total: data.length });
  }),
);

/* --------------------------- Owner: DM funnels ------------------------- */

const dmFunnelBody = z.object({
  name: z.string().min(1).max(160),
  keyword: z.string().min(1).max(80),
  entryMessage: z.string().min(1).max(1000),
  linkUrl: z.string().url().optional().or(z.literal("")),
  collectEmail: z.boolean().optional(),
  followUpMessage: z.string().max(1000).optional(),
  followUpDelayHours: z.number().int().min(1).max(720).optional(),
  commentReplyMessage: z.string().max(1000).optional().or(z.literal("")),
  active: z.boolean().optional(),
});

storeRouter.get(
  "/me/dm-funnels",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await StoreDmFunnelModel.find({ userId: req.authUserId! }).sort({ createdAt: -1 }).lean();
    res.json({ data });
  }),
);

storeRouter.post(
  "/me/dm-funnels",
  requireAuth,
  validate({ body: dmFunnelBody }),
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    const body = req.body as z.infer<typeof dmFunnelBody>;
    const doc = await StoreDmFunnelModel.create({
      ...body,
      storeId: store._id,
      userId: req.authUserId!,
      linkUrl: body.linkUrl || undefined,
      commentReplyMessage: body.commentReplyMessage || undefined,
      active: body.active ?? true,
    });
    res.status(201).json(doc.toObject());
  }),
);

storeRouter.patch(
  "/me/dm-funnels/:id",
  requireAuth,
  validate({ body: dmFunnelBody.partial() }),
  asyncHandler(async (req, res) => {
    const funnel = await StoreDmFunnelModel.findOne({ pub_id: req.params.id });
    if (!funnel || !funnel.userId.equals(req.authUserId!)) throw ApiError.notFound();
    Object.assign(funnel, req.body);
    await funnel.save();
    res.json(funnel.toObject());
  }),
);

storeRouter.delete(
  "/me/dm-funnels/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const funnel = await StoreDmFunnelModel.findOne({ pub_id: req.params.id });
    if (!funnel || !funnel.userId.equals(req.authUserId!)) throw ApiError.notFound();
    await StoreDmFunnelModel.deleteOne({ _id: funnel._id });
    res.json({ ok: true });
  }),
);

storeRouter.post(
  "/me/dm-funnels/simulate",
  requireAuth,
  validate({ body: z.object({ comment: z.string().min(1).max(500), email: z.string().email().optional() }) }),
  asyncHandler(async (req, res) => {
    const body = req.body as { comment: string; email?: string };
    const comment = body.comment.toLowerCase();
    const funnels = await StoreDmFunnelModel.find({ userId: req.authUserId!, active: true }).lean();
    const matched = funnels.find((f) => comment.includes(f.keyword));
    if (matched) {
      await StoreDmFunnelModel.updateOne(
        { _id: matched._id },
        {
          $inc: {
            "stats.comments": 1,
            "stats.dmsSent": 1,
            ...(body.email ? { "stats.emailsCollected": 1 } : {}),
          },
        },
      );
    }
    res.json({
      matched: !!matched,
      funnel: matched
        ? {
            id: matched._id,
            name: matched.name,
            keyword: matched.keyword,
            dm: matched.entryMessage,
            linkUrl: matched.linkUrl,
            collectsEmail: matched.collectEmail,
            followUpMessage: matched.followUpMessage,
          }
        : null,
    });
  }),
);

/* ---------------------------- Owner: leads ----------------------------- */

storeRouter.get(
  "/me/leads",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await StoreLeadModel.find({ ownerUserId: req.authUserId! }).sort({ createdAt: -1 }).lean();
    res.json({ data });
  }),
);

/* --------------------------- Owner: bookings --------------------------- */

storeRouter.get(
  "/me/bookings",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await StoreBookingModel.find({ ownerUserId: req.authUserId! }).sort({ createdAt: -1 }).lean();
    res.json({ data });
  }),
);

storeRouter.patch(
  "/me/bookings/:id",
  requireAuth,
  validate({ body: z.object({ status: z.enum(STORE_BOOKING_STATUSES) }) }),
  asyncHandler(async (req, res) => {
    const booking = await StoreBookingModel.findOne({ pub_id: req.params.id });
    if (!booking || !booking.ownerUserId.equals(req.authUserId!)) throw ApiError.notFound();

    const nextStatus = (req.body as { status: (typeof STORE_BOOKING_STATUSES)[number] }).status;
    if (booking.status !== "requested" && nextStatus !== "cancelled") {
      throw ApiError.businessRule("This booking can no longer be updated");
    }

    const amountUSD = Math.round((booking.priceUSD ?? 0) * 100) / 100;
    const useEscrow = env.PAYMENT_MODE === "escrow" && amountUSD > 0;

    if (nextStatus === "confirmed") {
      if (useEscrow && booking.paymentStatus === "held") {
        await releaseStoreBookingEscrow({
          sellerUserId: booking.ownerUserId,
          bookingId: booking._id,
          amountUSD,
          serviceTitle: booking.serviceTitle,
        });
        booking.paymentStatus = "released";
      }
      booking.status = "confirmed";
    } else if (nextStatus === "declined" || nextStatus === "cancelled") {
      if (useEscrow && booking.paymentStatus === "held") {
        await refundStoreBookingEscrow({
          buyerUserId: booking.buyerUserId,
          bookingId: booking._id,
          amountUSD,
          serviceTitle: booking.serviceTitle,
        });
        booking.paymentStatus = "refunded";
      }
      booking.status = nextStatus;
    } else {
      booking.status = nextStatus;
    }

    await booking.save();
    res.json(booking.toObject());
  }),
);

storeRouter.get(
  "/bookings/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await StoreBookingModel.find({ buyerUserId: req.authUserId! }).sort({ createdAt: -1 }).lean();
    res.json({ data });
  }),
);

/* ------------------------- Owner: short links -------------------------- */

const shortLinkBody = z.object({
  targetUrl: z.string().url(),
  title: z.string().max(160).optional(),
  code: z.string().max(40).optional(),
});

const shortCode = (raw?: string) => {
  const cleaned = (raw ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (cleaned) return cleaned.slice(0, 40);
  return Math.random().toString(36).slice(2, 8);
};

storeRouter.get(
  "/me/short-links",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await ShortLinkModel.find({ userId: req.authUserId! }).sort({ createdAt: -1 }).lean();
    res.json({ data });
  }),
);

storeRouter.post(
  "/me/short-links",
  requireAuth,
  validate({ body: shortLinkBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof shortLinkBody>;
    let code = shortCode(body.code);
    for (let n = 0; n < 20; n++) {
      const exists = await ShortLinkModel.findOne({ code }).lean();
      if (!exists) break;
      if (body.code) throw ApiError.conflict("That short code is already taken");
      code = shortCode();
    }
    const doc = await ShortLinkModel.create({
      userId: req.authUserId!,
      code,
      targetUrl: body.targetUrl,
      title: body.title,
    });
    res.status(201).json(doc.toObject());
  }),
);

storeRouter.delete(
  "/me/short-links/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const link = await ShortLinkModel.findOne({ pub_id: req.params.id });
    if (!link || !link.userId.equals(req.authUserId!)) throw ApiError.notFound();
    await ShortLinkModel.deleteOne({ _id: link._id });
    res.json({ ok: true });
  }),
);

/* ----------------- Owner: Instagram auto-reply rules ------------------- */

const igRuleBody = z.object({
  keyword: z.string().min(1).max(80),
  matchType: z.enum(IG_MATCH_TYPES).optional(),
  responseMessage: z.string().min(1).max(1000),
  linkUrl: z.string().url().optional().or(z.literal("")),
  commentReplyMessage: z.string().max(1000).optional().or(z.literal("")),
  active: z.boolean().optional(),
});

storeRouter.get(
  "/me/ig-rules",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await IgAutoReplyRuleModel.find({ userId: req.authUserId! }).sort({ createdAt: -1 }).lean();
    res.json({ data });
  }),
);

storeRouter.post(
  "/me/ig-rules",
  requireAuth,
  validate({ body: igRuleBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof igRuleBody>;
    const doc = await IgAutoReplyRuleModel.create({
      userId: req.authUserId!,
      keyword: body.keyword,
      matchType: body.matchType ?? "contains",
      responseMessage: body.responseMessage,
      linkUrl: body.linkUrl || undefined,
      commentReplyMessage: body.commentReplyMessage || undefined,
      active: body.active ?? true,
    });
    res.status(201).json(doc.toObject());
  }),
);

storeRouter.patch(
  "/me/ig-rules/:id",
  requireAuth,
  validate({ body: igRuleBody.partial() }),
  asyncHandler(async (req, res) => {
    const rule = await IgAutoReplyRuleModel.findOne({ pub_id: req.params.id });
    if (!rule || !rule.userId.equals(req.authUserId!)) throw ApiError.notFound();
    Object.assign(rule, req.body);
    await rule.save();
    res.json(rule.toObject());
  }),
);

storeRouter.delete(
  "/me/ig-rules/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const rule = await IgAutoReplyRuleModel.findOne({ pub_id: req.params.id });
    if (!rule || !rule.userId.equals(req.authUserId!)) throw ApiError.notFound();
    await IgAutoReplyRuleModel.deleteOne({ _id: rule._id });
    res.json({ ok: true });
  }),
);

storeRouter.post(
  "/me/ig-rules/simulate",
  requireAuth,
  validate({ body: z.object({ comment: z.string().min(1).max(500) }) }),
  asyncHandler(async (req, res) => {
    const comment = (req.body as { comment: string }).comment.toLowerCase();
    const rules = await IgAutoReplyRuleModel.find({ userId: req.authUserId!, active: true }).lean();
    const matched = rules.find((r) =>
      r.matchType === "exact" ? comment.trim() === r.keyword : comment.includes(r.keyword),
    );
    res.json({
      matched: !!matched,
      rule: matched
        ? { id: matched._id, keyword: matched.keyword, responseMessage: matched.responseMessage, linkUrl: matched.linkUrl }
        : null,
    });
  }),
);

/* ---------------------- Owner: Instagram connection -------------------- */

storeRouter.get(
  "/me/instagram/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getOrCreateStore(req.authUserId!, req.user!.role);
    let conn = await InstagramConnectionModel.findOne({ userId: req.authUserId! });
    if (!conn && isMetaEnvConnectionConfigured()) {
      conn = await upsertEnvConnectionForUser(req.authUserId!, store._id);
    }
    res.json({
      configured: isMetaLive(),
      oauthAvailable: isInstagramStoreConfigured(),
      envConnectionAvailable: isMetaEnvConnectionConfigured(),
      connection: conn ? serializeInstagramConnection(conn.toObject()) : null,
    });
  }),
);

storeRouter.get(
  "/me/instagram/events",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await InstagramProcessedEventModel.find({ ownerUserId: req.authUserId! })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ data: data.map(d => ({ ...d, pub_id: undefined, _id: d.pub_id })) });
  }),
);

storeRouter.get(
  "/me/instagram/connect",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isInstagramStoreConfigured()) {
      if (isMetaEnvConnectionConfigured()) {
        const store = await getOrCreateStore(req.authUserId!, req.user!.role);
        const conn = await upsertEnvConnectionForUser(req.authUserId!, store._id);
        res.json({
          mode: "env",
          connection: conn ? serializeInstagramConnection(conn.toObject()) : null,
        });
        return;
      }
      throw ApiError.businessRule("Instagram is not configured on the server yet. Set META_INSTAGRAM_APP_ID and META_INSTAGRAM_APP_SECRET.");
    }
    const state = signInstagramOAuthState(req.user!.sub);
    await ensureInstagramWebhookSubscription();
    res.json({ mode: "oauth", url: buildInstagramOAuthUrl(state) });    
  }),
);

storeRouter.get(
  "/me/instagram/oauth/callback",
  asyncHandler(async (req, res) => {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const redirectBase = `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/dashboard`;
    if (!code || !state) {
      res.redirect(`${redirectBase}?instagram=error`);
      return;
    }
    try {
      const pubId = verifyInstagramOAuthState(state);
      const user = await UserModel.findOne({ pub_id: pubId });
      if (!user) throw new Error("User not found");
      const store = await getOrCreateStore(user._id, user.role);
      const short = await exchangeInstagramOAuthCode(code);
      const long = await getLongLivedInstagramToken(short.access_token);
      let instagramAccountId = short.user_id;
      let instagramUsername: string | undefined;
      try {
        const profile = await fetchInstagramLoginProfile(long.access_token);
        if (profile.instagramAccountId) instagramAccountId = profile.instagramAccountId;
        instagramUsername = profile.username;
      } catch {
        // user_id from token exchange is sufficient
      }
      const tokenExpiresAt = long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : undefined;
      await connectInstagramLoginForUser({
        userId: user._id,
        storeId: store._id,
        instagramAccountId,
        instagramUsername,
        accessToken: long.access_token,
        tokenExpiresAt,
      });
      await ensureInstagramWebhookSubscription();
      res.redirect(`${redirectBase}?instagram=connected`);
    } catch (err) {
      console.error("Instagram store OAuth callback failed", err);
      res.redirect(`${redirectBase}?instagram=error`);
    }
  }),
);

storeRouter.delete(
  "/me/instagram",
  requireAuth,
  asyncHandler(async (req, res) => {
    await purgeInstagramUserData(req.authUserId!);
    res.json({ ok: true });
  }),
);

/* --------------- Owner: Instagram account + post insights -------------- */

storeRouter.get(
  "/me/instagram/account-insights",
  requireAuth,
  asyncHandler(async (req, res) => {
    const conn = await InstagramConnectionModel.findOne({ userId: req.authUserId! });
    const token = conn?.userAccessToken || conn?.pageAccessToken;
    if (!conn || !token || !conn.instagramAccountId) {
      throw ApiError.badRequest("Connect Instagram first to load account insights.");
    }

    const igId = conn.instagramAccountId;

    let profile: Awaited<ReturnType<typeof fetchInstagramCreatorProfile>> | null = null;
    try {
      profile = await fetchInstagramCreatorProfile(igId, token, { useInstagramHost: true });
    } catch {
      try {
        profile = await fetchInstagramCreatorProfile(igId, token);
      } catch {
        profile = null;
      }
    }

    const followers = profile?.followers_count ?? 0;
    let accountInsights: unknown = null;
    try {
      accountInsights = await fetchInstagramAccountInsights(igId, token, {
        metrics: ["total_interactions", "reach", "accounts_engaged"],
        period: "week",
        metricType: "total_value",
        useInstagramHost: true,
      });
    } catch {
      try {
        accountInsights = await fetchInstagramAccountInsights(igId, token, {
          metrics: ["total_interactions", "reach", "accounts_engaged"],
          period: "week",
          metricType: "total_value",
          useInstagramHost: false,
        });
      } catch {
        accountInsights = null;
      }
    }

    let managedEngagement: unknown = null;
    try {
      managedEngagement = await fetchInstagramManagedAccountAnalytics(igId, token, {
        preferInstagramHost: true,
        period: "week",
      });
    } catch {
      managedEngagement = null;
    }

    let loginAnalytics: unknown = null;
    try {
      loginAnalytics = await fetchInstagramLoginAnalytics(token, followers);
    } catch {
      loginAnalytics = null;
    }

    res.json({
      profile: profile
        ? {
            id: profile.id,
            username: profile.username ?? conn.instagramUsername,
            followers_count: profile.followers_count ?? 0,
            follows_count: profile.follows_count ?? 0,
            media_count: profile.media_count ?? 0,
            profile_picture_url: profile.profile_picture_url,
          }
        : {
            id: igId,
            username: conn.instagramUsername,
            followers_count: 0,
            follows_count: 0,
            media_count: 0,
          },
      accountInsights,
      /** Brand-matching ER = total_interactions/followers; reach ER = accounts_engaged/reach */
      managedEngagement,
      analytics: loginAnalytics,
      fetchedAt: new Date().toISOString(),
    });
  }),
);

const ApifyIgProfileSchema = z.object({
  username: z.string().min(1).max(200),
});

/**
 * Fetch Instagram profile and real-time follower count using Apify Instagram Profile Scraper actor.
 */
storeRouter.post(
  "/me/instagram/apify-profile",
  requireAuth,
  validate({ body: ApifyIgProfileSchema }),
  asyncHandler(async (req, res) => {
    const { username } = req.body as z.infer<typeof ApifyIgProfileSchema>;
    const cleanUser = username.trim().replace(/^@+/, "");

    // 1. Try querying intelligence-service if configured
    const intelUrl = env.INTELLIGENCE_SERVICE_URL?.trim().replace(/\/$/, "");
    if (intelUrl) {
      try {
        const intelRes = await fetch(`${intelUrl}/v1/instagram/profile`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(env.INTELLIGENCE_API_KEY ? { Authorization: `Bearer ${env.INTELLIGENCE_API_KEY}` } : {}),
          },
          body: JSON.stringify({ username: cleanUser }),
          signal: AbortSignal.timeout(30_000),
        });
        if (intelRes.ok) {
          const json = await intelRes.json();
          res.json(json);
          return;
        }
      } catch (err) {
        console.warn("[store:apify-profile] Intelligence service call failed, attempting fallback", err);
      }
    }

    // 2. Direct Apify fallback if token is in main-service env
    const apifyToken = process.env.APIFY_TOKEN?.trim();
    if (apifyToken) {
      const actorId = process.env.APIFY_INSTAGRAM_PROFILE_ACTOR?.trim() || "dSCLg0C3YEZ83HzYX";
      const url = `https://api.apify.com/v2/acts/${actorId.includes("/") ? actorId.replace("/", "~") : actorId}/run-sync-get-dataset-items?token=${encodeURIComponent(apifyToken)}`;
      try {
        const apifyRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ usernames: [cleanUser], includeAboutSection: false }),
          signal: AbortSignal.timeout(60_000),
        });
        if (apifyRes.ok) {
          const items = (await apifyRes.json()) as Record<string, unknown>[];
          if (Array.isArray(items) && items.length > 0) {
            const raw = items[0];
            const followersCount =
              typeof raw.followersCount === "number"
                ? raw.followersCount
                : typeof raw.followerCount === "number"
                ? raw.followerCount
                : typeof raw.followers === "number"
                ? raw.followers
                : 0;

            const latestPostsRaw = Array.isArray(raw.latestPosts) ? (raw.latestPosts as Record<string, unknown>[]) : [];
            const latestPostsMetrics = latestPostsRaw.slice(0, 5).map((p) => ({
              id: p.id ? String(p.id) : undefined,
              type: p.type ? String(p.type) : undefined,
              shortCode: p.shortCode ? String(p.shortCode) : undefined,
              url: p.url ? String(p.url) : undefined,
              likesCount: typeof p.likesCount === "number" ? p.likesCount : 0,
              commentsCount: typeof p.commentsCount === "number" ? p.commentsCount : 0,
              videoViewCount: typeof p.videoViewCount === "number" ? p.videoViewCount : undefined,
              timestamp: p.timestamp ? String(p.timestamp) : undefined,
            }));

            res.json({
              success: true,
              profile: {
                inputUrl: raw.inputUrl ?? `https://www.instagram.com/${cleanUser}`,
                id: raw.id ? String(raw.id) : undefined,
                username: raw.username ?? cleanUser,
                url: raw.url ?? `https://www.instagram.com/${cleanUser}`,
                fullName: raw.fullName ?? raw.full_name ?? undefined,
                biography: raw.biography ?? raw.bio ?? undefined,
                followersCount,
                followsCount: typeof raw.followsCount === "number" ? raw.followsCount : undefined,
                postsCount: typeof raw.postsCount === "number" ? raw.postsCount : undefined,
                verified: typeof raw.verified === "boolean" ? raw.verified : undefined,
                profilePicUrl: raw.profilePicUrl ?? raw.profile_pic_url ?? undefined,
                profilePicUrlHD: raw.profilePicUrlHD ?? undefined,
                latestPostsMetrics,
                fbid: raw.fbid ? String(raw.fbid) : undefined,
              },
            });
            return;
          }
        }
      } catch (apifyErr) {
        console.warn("[store:apify-profile] Direct Apify fetch failed", apifyErr);
      }
    }

    throw ApiError.businessRule("Apify profile fetching is not configured or unavailable.");
  }),
);

const ApifyXProfileSchema = z.object({
  username: z.string().min(1).max(200),
});

/**
 * Fetch X (Twitter) profile and real-time follower count using Apify X Profile Scraper actor (V38PZzpEgOfeeWvZY).
 */
const fetchXApifyProfileHandler = asyncHandler(async (req, res) => {
  const { username } = req.body as z.infer<typeof ApifyXProfileSchema>;
  const cleanUser = username.trim().replace(/^@+/, "");

  // 1. Try querying intelligence-service if configured
  const intelUrl = env.INTELLIGENCE_SERVICE_URL?.trim().replace(/\/$/, "");
  if (intelUrl) {
    try {
      const intelRes = await fetch(`${intelUrl}/v1/x/profile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(env.INTELLIGENCE_API_KEY ? { Authorization: `Bearer ${env.INTELLIGENCE_API_KEY}` } : {}),
        },
        body: JSON.stringify({ username: cleanUser }),
        signal: AbortSignal.timeout(30_000),
      });
      if (intelRes.ok) {
        const json = await intelRes.json();
        res.json(json);
        return;
      }
    } catch (err) {
      console.warn("[store:x-apify-profile] Intelligence service call failed, attempting fallback", err);
    }
  }

  // 2. Direct Apify fallback if token is in main-service env
  const apifyToken = process.env.APIFY_TOKEN?.trim();
  if (apifyToken) {
    const actorId = process.env.APIFY_X_PROFILE_ACTOR?.trim() || "V38PZzpEgOfeeWvZY";
    const url = `https://api.apify.com/v2/acts/${actorId.includes("/") ? actorId.replace("/", "~") : actorId}/run-sync-get-dataset-items?token=${encodeURIComponent(apifyToken)}`;
    try {
      const apifyRes = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customMapFunction: "(object) => { return {...object} }",
          getAbout: true,
          getFollowers: false,
          getFollowing: false,
          getRetweeters: false,
          includeUnavailableUsers: false,
          maxItems: 1,
          twitterHandles: [cleanUser],
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (apifyRes.ok) {
        const items = (await apifyRes.json()) as Record<string, unknown>[];
        if (Array.isArray(items) && items.length > 0) {
          const raw = items[0];
          const followersCount =
            typeof raw.followers === "number" ? raw.followers
            : typeof raw.followersCount === "number" ? raw.followersCount
            : typeof raw.followers_count === "number" ? raw.followers_count
            : 0;

          const aboutObj = typeof raw.about === "object" && raw.about !== null ? (raw.about as Record<string, unknown>) : {};

          res.json({
            success: true,
            profile: {
              inputUrl: raw.inputSource ? `https://x.com/${raw.inputSource}` : `https://x.com/${cleanUser}`,
              id: raw.id ? String(raw.id) : undefined,
              username: (raw.userName as string) ?? (raw.username as string) ?? (raw.screen_name as string) ?? cleanUser,
              url: (raw.url as string) ?? (raw.twitterUrl as string) ?? `https://x.com/${cleanUser}`,
              name: (raw.name as string) ?? undefined,
              description: (raw.description as string) ?? (raw.bio as string) ?? undefined,
              followersCount,
              followingCount: typeof raw.following === "number" ? raw.following : typeof raw.followingCount === "number" ? raw.followingCount : undefined,
              tweetCount: typeof raw.statusesCount === "number" ? raw.statusesCount : typeof raw.tweetCount === "number" ? raw.tweetCount : undefined,
              verified: typeof raw.isVerified === "boolean" ? raw.isVerified : typeof raw.verified === "boolean" ? raw.verified : undefined,
              profileImageUrl: (raw.profilePicture as string) ?? (aboutObj.avatarUrl as string) ?? (raw.profileImageUrl as string) ?? undefined,
            },
          });
          return;
        }
      }
    } catch (apifyErr) {
      console.warn("[store:x-apify-profile] Direct Apify fetch failed", apifyErr);
    }
  }

  throw ApiError.businessRule("Apify profile fetching is not configured or unavailable.");
});

storeRouter.post("/me/x/apify-profile", requireAuth, validate({ body: ApifyXProfileSchema }), fetchXApifyProfileHandler);
storeRouter.post("/me/twitter/apify-profile", requireAuth, validate({ body: ApifyXProfileSchema }), fetchXApifyProfileHandler);


storeRouter.get(
  "/me/instagram/post-insights",
  requireAuth,
  asyncHandler(async (req, res) => {
    const conn = await InstagramConnectionModel.findOne({ userId: req.authUserId! });
    const token = conn?.userAccessToken || conn?.pageAccessToken;
    if (!conn || !token || !conn.instagramAccountId) {
      throw ApiError.badRequest("Connect Instagram first to load post insights.");
    }

    const limitRaw = Number(req.query.limit ?? 12);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 25) : 12;
    const igId = conn.instagramAccountId;

    let media: Awaited<ReturnType<typeof fetchInstagramMedia>>["data"] = [];
    try {
      const mediaRes = await fetchInstagramMedia(igId, token, limit);
      media = mediaRes.data ?? [];
    } catch {
      media = [];
    }

    const posts = await Promise.all(
      media.map(async (item) => {
        let insights: unknown = null;
        try {
          insights = await fetchInstagramMediaInsights(item.id, token);
        } catch {
          insights = null;
        }
        return {
          id: item.id,
          caption: item.caption ?? "",
          media_type: item.media_type ?? "UNKNOWN",
          timestamp: item.timestamp ?? null,
          like_count: item.like_count ?? 0,
          comments_count: item.comments_count ?? 0,
          insights,
        };
      }),
    );

    res.json({
      data: posts,
      fetchedAt: new Date().toISOString(),
    });
  }),
);

/* --------------------------- Course access ----------------------------- */

storeRouter.get(
  "/courses/:productId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const product = await StoreProductModel.findOne({ pub_id: req.params.productId }).lean();
    if (!product || product.type !== "course") throw ApiError.notFound("Course not found");
    const isOwner = product.userId.equals(req.authUserId!);
    const hasAccess =
      isOwner ||
      (await StoreOrderModel.exists({
        productId: product._id,
        buyerUserId: req.authUserId!,
        status: { $in: ["paid", "fulfilled"] },
      }));
    if (!hasAccess) throw ApiError.forbidden("Purchase this course to access lessons");
    res.json({
      id: product._id,
      title: product.title,
      description: product.description,
      coverImageUrl: product.coverImageUrl,
      lessons: product.lessons ?? [],
      owner: isOwner,
    });
  }),
);

/* ----------------------- Buyer: orders / downloads --------------------- */

const buyerOrdersQuery = paginationQuerySchema.extend({
  q: z.string().max(120).optional(),
  status: z.enum(STORE_ORDER_STATUSES).optional(),
  fulfillmentStatus: z.enum(STORE_FULFILLMENT_STATUSES).optional(),
});

storeRouter.get(
  "/orders",
  requireAuth,
  validate({ query: buyerOrdersQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof buyerOrdersQuery>;
    const filter: Record<string, unknown> = { buyerUserId: req.authUserId! };
    if (q.status) filter.status = q.status;
    if (q.fulfillmentStatus) filter.fulfillmentStatus = q.fulfillmentStatus;
    if (q.q?.trim()) {
      const term = q.q.trim();
      filter.$or = [
        { productTitle: { $regex: term, $options: "i" } },
        { _id: { $regex: term, $options: "i" } },
      ];
    }
    const skip = (q.page - 1) * q.pageSize;
    const [data, total] = await Promise.all([
      StoreOrderModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(q.pageSize).lean(),
      StoreOrderModel.countDocuments(filter),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

storeRouter.get(
  "/me/orders",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await StoreOrderModel.find({ sellerUserId: req.authUserId! }).sort({ createdAt: -1 }).lean();
    res.json({ data });
  }),
);

storeRouter.patch(
  "/me/orders/:id/fulfill",
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await StoreOrderModel.findOne({ pub_id: req.params.id });
    if (!order || !order.sellerUserId.equals(req.authUserId!)) throw ApiError.notFound();
    if (order.status !== "escrowed") {
      throw ApiError.businessRule("Only escrowed orders can be marked fulfilled");
    }
    const amountUSD = Math.round((order.amountUSD ?? 0) * 100) / 100;
    if (env.PAYMENT_MODE === "escrow" && amountUSD > 0) {
      await releaseStoreOrderEscrow({
        sellerUserId: order.sellerUserId,
        orderId: order._id,
        amountUSD,
        productTitle: order.productTitle,
      });
    }
    order.status = "fulfilled";
    await order.save();
    await notifyUser({
      userId: order.buyerUserId,
      type: "store_order_fulfilled",
      title: "Order fulfilled",
      body: `${order.productTitle} has been marked fulfilled by the seller.`,
      link: "/shopper/orders",
      meta: { orderId: order._id },
    });
    res.json(order.toObject());
  }),
);

storeRouter.patch(
  "/me/orders/:id/refund",
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await StoreOrderModel.findOne({ pub_id: req.params.id });
    if (!order || !order.sellerUserId.equals(req.authUserId!)) throw ApiError.notFound();
    if (order.status !== "escrowed") {
      throw ApiError.businessRule("Only escrowed orders can be refunded");
    }
    const amountUSD = Math.round((order.amountUSD ?? 0) * 100) / 100;
    if (env.PAYMENT_MODE === "escrow" && amountUSD > 0) {
      await refundStoreOrderEscrow({
        buyerUserId: order.buyerUserId,
        orderId: order._id,
        amountUSD,
        productTitle: order.productTitle,
      });
    }
    order.status = "refunded";
    await order.save();
    const product = await StoreProductModel.findById(order.productId).lean();
    if (product?.trackInventory) {
      await StoreProductModel.updateOne({ _id: product._id }, { $inc: { inventoryQty: 1 } });
    }
    await notifyUser({
      userId: order.buyerUserId,
      type: "store_order_refunded",
      title: "Order refunded",
      body: `${order.productTitle} was refunded${amountUSD > 0 ? ` ($${amountUSD.toFixed(2)})` : ""}.`,
      link: "/shopper/orders",
      meta: { orderId: order._id },
    });
    res.json(order.toObject());
  }),
);

storeRouter.patch(
  "/me/orders/:id/fulfillment",
  requireAuth,
  validate({ body: z.object({ fulfillmentStatus: z.enum(STORE_FULFILLMENT_STATUSES) }) }),
  asyncHandler(async (req, res) => {
    const order = await StoreOrderModel.findOne({ pub_id: req.params.id });
    if (!order || !order.sellerUserId.equals(req.authUserId!)) throw ApiError.notFound();
    const { fulfillmentStatus } = req.body as { fulfillmentStatus: (typeof STORE_FULFILLMENT_STATUSES)[number] };
    order.fulfillmentStatus = fulfillmentStatus;
    await order.save();
    await notifyUser({
      userId: order.buyerUserId,
      type: "store_order_update",
      title: "Order update",
      body: `${order.productTitle} is now ${fulfillmentStatus}.`,
      link: "/shopper/orders",
      meta: { orderId: order._id },
    });
    res.json(order.toObject());
  }),
);

const shippingAddressBody = z.object({
  name: z.string().min(1).max(120),
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(1).max(80),
  region: z.string().max(80).optional(),
  postalCode: z.string().min(1).max(20),
  country: z.string().min(1).max(80).default("United States"),
  phone: z.string().max(40).optional(),
});

const shopperAddressBody = shippingAddressBody.extend({
  label: z.string().max(40).optional(),
  isDefault: z.boolean().optional(),
});

storeRouter.get(
  "/shopper/addresses",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await ShopperAddressModel.find({ userId: req.authUserId! }).sort({ isDefault: -1, createdAt: -1 }).lean();
    res.json({ data });
  }),
);

storeRouter.post(
  "/shopper/addresses",
  requireAuth,
  validate({ body: shopperAddressBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof shopperAddressBody>;
    if (body.isDefault) {
      await ShopperAddressModel.updateMany({ userId: req.authUserId! }, { $set: { isDefault: false } });
    }
    const doc = await ShopperAddressModel.create({
      userId: req.authUserId!,
      ...body,
      isDefault: body.isDefault ?? !(await ShopperAddressModel.exists({ userId: req.authUserId! })),
    });
    res.status(201).json(doc.toObject());
  }),
);

storeRouter.patch(
  "/shopper/addresses/:id",
  requireAuth,
  validate({ body: shopperAddressBody.partial() }),
  asyncHandler(async (req, res) => {
    const doc = await ShopperAddressModel.findOne({ pub_id: req.params.id, userId: req.authUserId! });
    if (!doc) throw ApiError.notFound();
    const body = req.body as Partial<z.infer<typeof shopperAddressBody>>;
    if (body.isDefault) {
      await ShopperAddressModel.updateMany({ userId: req.authUserId! }, { $set: { isDefault: false } });
    }
    Object.assign(doc, body);
    await doc.save();
    res.json(doc.toObject());
  }),
);

storeRouter.delete(
  "/shopper/addresses/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const doc = await ShopperAddressModel.findOneAndDelete({ pub_id: req.params.id, userId: req.authUserId! });
    if (!doc) throw ApiError.notFound();
    res.json({ ok: true });
  }),
);

const cartCheckoutBody = z.object({
  storeSlug: z.string().min(1).max(80),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
        selectedColor: z.string().max(40).optional(),
        selectedSize: z.string().max(40).optional(),
      }),
    )
    .min(1)
    .max(30),
  shippingAddress: shippingAddressBody.optional(),
});

storeRouter.post(
  "/shop/checkout",
  requireAuth,
  validate({ body: cartCheckoutBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof cartCheckoutBody>;
    const slug = body.storeSlug.toLowerCase();
    const store = await StorePageModel.findOne({ slug }).lean();
    if (!store || !store.published) throw ApiError.notFound("Store not found");

    const lines = [];
    let totalUSD = 0;
    for (const item of body.items) {
      const product = await StoreProductModel.findById(item.productId).lean();
      if (!product || !product.published || product.storeId !== store._id) {
        throw ApiError.notFound("Product not available");
      }
      if (product.type === "external") throw ApiError.businessRule("External products cannot be added to cart");
      if (!productInStock(product)) throw ApiError.businessRule(`${product.title} is out of stock`);
      lines.push({
        product,
        quantity: item.quantity,
        selectedColor: item.selectedColor,
        selectedSize: item.selectedSize,
      });
      totalUSD += Math.round((product.priceUSD ?? 0) * 100) / 100 * item.quantity;
    }

    const userId = req.authUserId!;
    await assertNotBlocklisted(userId);
    if (store.userId.equals(userId)) throw ApiError.businessRule("You cannot buy from your own store");

    const shippingAddress = body.shippingAddress;

    if (totalUSD <= 0) {
      const orders = await purchaseStoreCart({ lines, buyerUserId: userId, shippingAddress });
      res.status(201).json({ mode: "free", orders: orders.map((o) => o.toObject()) });
      return;
    }

    if (!env.PSP_ENABLED) {
      throw ApiError.businessRule("Card checkout is not enabled.");
    }

    const amountCents = Math.round(totalUSD * 100);
    const cartItems = JSON.stringify(body.items);

    const checkout = await PaymentCheckoutModel.create({
      userId,
      kind: "store_cart",
      status: "pending",
      amountCents,
      metadata: {
        storeSlug: slug,
        storeId: store._id,
        cartItems,
        shippingAddress,
      },
    });

    const appBase = env.APP_PUBLIC_URL.replace(/\/$/, "");
    const successUrl = `${appBase}/shopper/orders?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${appBase}/shop/${slug}?checkout=cancelled`;

    if (isStripeLive()) {
      const user = await UserModel.findById(userId).select("email").lean();
      const session = await createStripeCheckoutSession({
        amountCents,
        successUrl,
        cancelUrl,
        customerEmail: user?.email,
        description: `${store.title} — ${body.items.length} item(s)`,
        metadata: { checkoutId: String(checkout._id), userId: String(userId), storeSlug: slug },
      });
      checkout.stripeSessionId = session.sessionId;
      await checkout.save();
      res.status(201).json({ checkoutId: checkout._id, mode: "stripe", url: session.url });
      return;
    }

    res.status(201).json({
      checkoutId: checkout._id,
      mode: "demo",
      demoConfirm: true,
      message: "Demo PSP: call POST /v1/store/checkout/:id/confirm to complete.",
    });
  }),
);

storeRouter.post(
  "/products/:id/buy",
  requireAuth,
  asyncHandler(async (req, res) => {
    const product = await StoreProductModel.findOne({ pub_id: req.params.id }).lean();
    if (!product || !product.published) throw ApiError.notFound("Product not available");
    const order = await purchaseStoreProduct({ product, buyerUserId: req.authUserId! });
    res.status(201).json(order.toObject());
  }),
);

const storeCheckoutBody = z.object({
  storeSlug: z.string().min(1).max(80).optional(),
});

storeRouter.post(
  "/products/:id/checkout",
  requireAuth,
  validate({ body: storeCheckoutBody }),
  asyncHandler(async (req, res) => {
    if (!env.PSP_ENABLED) {
      throw ApiError.businessRule("Card checkout is not enabled.");
    }

    const product = await StoreProductModel.findOne({ pub_id: req.params.id }).lean();
    if (!product || !product.published) throw ApiError.notFound("Product not available");
    if (product.type === "external") {
      throw ApiError.businessRule("External products are not purchased on-platform");
    }

    const amountUSD = Math.round((product.priceUSD ?? 0) * 100) / 100;
    if (amountUSD <= 0) {
      const order = await purchaseStoreProduct({ product, buyerUserId: req.authUserId! });
      res.status(201).json({ mode: "free", order: order.toObject() });
      return;
    }

    const userId = req.authUserId!;
    await assertNotBlocklisted(userId);
    if (product.userId === userId) {
      throw ApiError.businessRule("You cannot buy your own product");
    }

    const body = req.body as z.infer<typeof storeCheckoutBody>;
    const amountCents = Math.round(amountUSD * 100);

    const checkout = await PaymentCheckoutModel.create({
      userId,
      kind: "store_product",
      status: "pending",
      amountCents,
      metadata: {
        productId: product._id,
        productTitle: product.title,
        storeSlug: body.storeSlug?.toLowerCase(),
      },
    });

    const appBase = env.APP_PUBLIC_URL.replace(/\/$/, "");
    const slug = body.storeSlug?.toLowerCase() ?? "shop";
    const successUrl = `${appBase}/shopper/orders?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${appBase}/shop/${slug}?checkout=cancelled`;

    if (isStripeLive()) {
      const user = await UserModel.findById(userId).select("email").lean();
      const session = await createStripeCheckoutSession({
        amountCents,
        successUrl,
        cancelUrl,
        customerEmail: user?.email,
        description: product.title,
        metadata: { checkoutId: String(checkout._id), productId: String(product._id), userId: String(userId) },
      });
      checkout.stripeSessionId = session.sessionId;
      await checkout.save();
      res.status(201).json({ checkoutId: checkout._id, mode: "stripe", url: session.url });
      return;
    }

    res.status(201).json({
      checkoutId: checkout._id,
      mode: "demo",
      demoConfirm: true,
      message: "Demo PSP: call POST /v1/payments/checkout/:id/confirm to complete.",
    });
  }),
);

storeRouter.post(
  "/checkout/:checkoutId/confirm",
  requireAuth,
  validate({
    params: z.object({ checkoutId: z.string().regex(/^chk_[A-Za-z0-9]+$/) }),
  }),
  asyncHandler(async (req, res) => {
    const { checkoutId } = req.params as { checkoutId: string };
    const row = await PaymentCheckoutModel.findById(checkoutId).lean();
    if (!row || !row.userId.equals(req.authUserId!)) throw ApiError.notFound("Checkout not found");
    if (row.kind !== "store_product" && row.kind !== "store_cart") throw ApiError.badRequest("Not a store checkout");

    if (isStripeLive() && row.stripeSessionId) {
      throw ApiError.businessRule("Complete payment on the Stripe Checkout page");
    }

    const result = await completePaymentCheckout(checkoutId, req.authUserId!);
    const meta = result.checkout.metadata as { orderId?: string; orderIds?: string[] };
    res.json({
      checkoutId: result.checkout._id,
      status: result.checkout.status,
      orderId: meta.orderId,
      orderIds: meta.orderIds,
      order: "order" in result ? result.order : undefined,
      orders: "orders" in result ? result.orders : undefined,
    });
  }),
);

/* ------------------------------- Public -------------------------------- */

type LeanProduct = {
  _id: Types.ObjectId;
  pub_id: string;
  title: string;
  description?: string;
  category?: string;
  type: string;
  priceUSD: number;
  coverImageUrl?: string;
  externalUrl?: string;
  lessons?: { id: string }[];
  colors?: (string | { name: string; hex?: string })[];
  sizes?: string[];
  trackInventory?: boolean;
  inventoryQty?: number;
};

function mapPublicProduct(p: LeanProduct) {
  return {
    id: p.pub_id,
    title: p.title,
    description: p.description,
    category: p.category,
    type: p.type,
    priceUSD: p.priceUSD,
    coverImageUrl: serializeMediaValue(p.coverImageUrl) ?? undefined,
    externalUrl: p.externalUrl,
    lessonCount: p.type === "course" ? (p.lessons ?? []).length : undefined,
    colors: p.type === "physical" ? normalizeStoredProductColors(p.colors) : undefined,
    sizes: p.type === "physical" ? p.sizes ?? [] : undefined,
    trackInventory: !!p.trackInventory,
    inventoryQty: p.trackInventory ? (p.inventoryQty ?? 0) : undefined,
    inStock: !p.trackInventory || (p.inventoryQty ?? 0) > 0,
  };
}

function normalizeProductCategory(category?: string | null) {
  const trimmed = category?.trim();
  return trimmed || "Featured";
}

async function resolvePublicStore(slug: string, userId?: Types.ObjectId) {
  const store = await StorePageModel.findOne({
    slug: slug.toLowerCase(),
  }).lean();
  if (!store) throw ApiError.notFound("Store not found");
  const isOwner = userId?.equals(store.userId) ?? false;
  if (!store.published && !isOwner) throw ApiError.notFound("Store not found");
  if (store.published && !isOwner) {
    const sub = await getLinkmeSubscriptionForStore(store._id);
    if (sub && !hasLinkmeAccess(sub)) throw ApiError.notFound("Store not found");
  }
  return { store, isOwner };
}

async function listPublicProductCategories(storeId: Types.ObjectId) {
  const raw = await StoreProductModel.distinct("category", { storeId, published: true });
  const set = new Set<string>();
  for (const c of raw) set.add(normalizeProductCategory(typeof c === "string" ? c : undefined));
  return [...set].sort((a, b) => a.localeCompare(b));
}

const publicProductsQuery = paginationQuerySchema.extend({
  q: z.string().max(120).optional(),
  category: z.string().max(80).optional(),
  type: z.enum(STORE_PRODUCT_TYPES).optional(),
  priceMin: z.coerce.number().min(0).optional(),
  priceMax: z.coerce.number().min(0).optional(),
  sort: z.enum(["featured", "price_asc", "price_desc", "name"]).default("featured"),
  inStock: z
    .union([z.literal("true"), z.literal("false"), z.literal("1"), z.literal("0")])
    .optional()
    .transform((v) => v === "true" || v === "1"),
  productId: z.string().min(1).optional(),
});

async function bumpDaily(storeId: Types.ObjectId, field: "views" | "clicks") {
  await StoreVisitModel.updateOne(
    { storeId, date: todayUTC() },
    { $inc: { [field]: 1 }, $setOnInsert: { storeId, date: todayUTC() } },
    { upsert: true },
  );
}

storeRouter.get(
  "/public/:slug",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const slug = req.params.slug.toLowerCase();
    const { store, isOwner } = await resolvePublicStore(slug, req.authUserId);

    const [products, miniApps] = await Promise.all([
      StoreProductModel.find({ storeId: store._id, published: true }).sort({ createdAt: -1 }).lean(),
      StoreMiniAppModel.find({ storeId: store._id, active: true })
        .sort({ order: 1, createdAt: -1 })
        .select("-userId -storeId")
        .lean(),
    ]);
    const now = Date.now();
    const links = (store.links ?? []).filter((l) => {
      if (!l.active) return false;
      if (l.startsAt && new Date(l.startsAt).getTime() > now) return false;
      if (l.endsAt && new Date(l.endsAt).getTime() < now) return false;
      return true;
    });
    const serialized = await serializeStoreWithProfileAvatar(store);
    const serializedLinks = links.map((link) => {
      const serialized = serializeMediaFields(link as unknown as Record<string, unknown>);
      return enrichShoutLink(serialized);
    });
    const verified = await resolveStoreVerified(store);
    sendCachedJsonResponse(req, res, {
      ...serialized,
      verified,
      preview: !store.published && isOwner,
      links: serializedLinks,
      products: products.map((p) => mapPublicProduct(p as LeanProduct)),
      miniApps: serializeMiniApps(miniApps),
    });
  }),
);

storeRouter.get(
  "/public/:slug/social-stats",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const slug = req.params.slug.toLowerCase();
    const { store } = await resolvePublicStore(slug, req.authUserId);
    const stats = await resolveStoreSocialFollowerStats(store.social as Record<string, string | undefined>);
    res.json(stats);
  }),
);

storeRouter.get(
  "/public/:slug/products",
  optionalAuth,
  validate({ query: publicProductsQuery }),
  asyncHandler(async (req, res) => {
    const slug = req.params.slug.toLowerCase();
    const q = req.query as unknown as z.infer<typeof publicProductsQuery>;
    const { store } = await resolvePublicStore(slug, req.authUserId);

    const and: Record<string, unknown>[] = [{ storeId: store._id, published: true }];
    if (q.productId) and.push({ _id: q.productId });
    if (q.type) and.push({ type: q.type });
    if (q.priceMin !== undefined || q.priceMax !== undefined) {
      const price: Record<string, number> = {};
      if (q.priceMin !== undefined) price.$gte = q.priceMin;
      if (q.priceMax !== undefined) price.$lte = q.priceMax;
      and.push({ priceUSD: price });
    }
    if (q.category && q.category !== "All") {
      if (q.category === "Featured") {
        and.push({ $or: [{ category: { $exists: false } }, { category: null }, { category: "" }] });
      } else {
        and.push({ category: q.category });
      }
    }
    if (q.inStock) {
      and.push({ $or: [{ trackInventory: { $ne: true } }, { inventoryQty: { $gt: 0 } }] });
    }
    if (q.q?.trim()) {
      const re = new RegExp(escapeRegex(q.q.trim()), "i");
      and.push({ $or: [{ title: re }, { description: re }, { category: re }] });
    }
    const filter = and.length === 1 ? and[0]! : { $and: and };

    const sort: Record<string, 1 | -1> =
      q.sort === "price_asc"
        ? { priceUSD: 1 }
        : q.sort === "price_desc"
          ? { priceUSD: -1 }
          : q.sort === "name"
            ? { title: 1 }
            : { createdAt: -1 };

    const skip = (q.page - 1) * q.pageSize;
    const [total, rows, categories] = await Promise.all([
      StoreProductModel.countDocuments(filter),
      StoreProductModel.find(filter).sort(sort).skip(skip).limit(q.pageSize).lean(),
      listPublicProductCategories(store._id),
    ]);

    sendCachedJsonResponse(req, res, {
      data: rows.map((p) => mapPublicProduct(p as LeanProduct)),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
      categories,
    });
  }),
);

const miniAppInteractionBody = z.object({
  optionId: z.string().optional(),
  email: z.string().email().optional(),
  name: z.string().max(160).optional(),
  value: z.number().optional(),
  deviceFingerprint: z.string().min(8).max(128),
});

storeRouter.post(
  "/public/:slug/mini-apps/:id/interact",
  optionalAuth,
  validate({ body: miniAppInteractionBody }),
  asyncHandler(async (req, res) => {
    const { store } = await resolvePublicStore(req.params.slug.toLowerCase(), req.authUserId);
    const app = await findStoreMiniAppByClientId(store._id, req.params.id, { active: true });
    if (!app) throw ApiError.notFound("Mini app not found");
    const body = req.body as z.infer<typeof miniAppInteractionBody>;
    const visitor = visitorContextFromRequest(req, body.deviceFingerprint);
    const kind = resolveResponseKind(app.type, body);

    await enforceMiniAppAntiAbuse({
      miniAppId: app._id,
      kind,
      clientIp: visitor.clientIp,
      deviceFingerprint: visitor.deviceFingerprint,
      visitorUserId: req.authUserId,
    });

    if (app.type === "countdown" && !body.email?.trim()) {
      throw ApiError.badRequest("Email is required for countdown reminders");
    }
    if (app.type === "event_rsvp" && !body.email?.trim()) {
      throw ApiError.badRequest("Email is required to confirm RSVP");
    }

    const inc: Record<string, number> = { "stats.interactions": 1 };
    if (body.email || body.name || body.value !== undefined) inc["stats.completions"] = 1;
    if ((app.type === "poll" || app.type === "quiz" || app.type === "event_rsvp") && body.optionId) {
      await StoreMiniAppModel.updateOne(
        { _id: app._id, "options.id": body.optionId },
        { $inc: { ...inc, "options.$.votes": 1 } },
      );
    } else {
      await StoreMiniAppModel.updateOne({ _id: app._id }, { $inc: inc });
    }

    await recordMiniAppResponse({
      storeId: store._id,
      ownerUserId: store.userId,
      app,
      body,
      visitorUserId: req.authUserId,
      visitor,
    });

    res.json({ ok: true });
  }),
);

const tipBody = z.object({
  amountUSD: z.number().positive().max(10_000),
  deviceFingerprint: z.string().min(8).max(128),
});

storeRouter.post(
  "/public/:slug/mini-apps/:id/tip",
  requireAuth,
  validate({ body: tipBody }),
  asyncHandler(async (req, res) => {
    const { store } = await resolvePublicStore(req.params.slug.toLowerCase(), req.authUserId);
    const app = await findStoreMiniAppByClientId(store._id, req.params.id, { active: true });
    if (!app || !isTipCollectorType(app.type)) throw ApiError.notFound("Tip collector not found");
    const body = req.body as z.infer<typeof tipBody>;
    const result = await collectStoreTip({
      storeId: store._id,
      sellerUserId: store.userId,
      miniAppId: app._id,
      miniAppTitle: app.title,
      buyerUserId: req.authUserId!,
      amountUSD: body.amountUSD,
      settings: (app.settings ?? {}) as Record<string, unknown>,
    });

    const visitor = visitorContextFromRequest(req, body.deviceFingerprint);

    await recordMiniAppResponse({
      storeId: store._id,
      ownerUserId: store.userId,
      app,
      body: { value: result.amountUSD },
      visitorUserId: req.authUserId!,
      referenceId: result.tipRef,
      valueUSD: result.amountUSD,
      visitor,
    });

    res.json({ ok: true, amountUSD: result.amountUSD });
  }),
);

const leadBody = z.object({
  name: z.string().max(160).optional(),
  email: z.string().email().max(200),
  phone: z.string().max(60).optional(),
});

storeRouter.post(
  "/public/:slug/lead",
  validate({ body: leadBody }),
  asyncHandler(async (req, res) => {
    const store = await StorePageModel.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!store || !store.published || !store.leadCapture?.enabled) {
      throw ApiError.notFound("Lead capture is not available");
    }
    const body = req.body as z.infer<typeof leadBody>;
    await StoreLeadModel.updateOne(
      { storeId: store._id, email: body.email.toLowerCase() },
      {
        $setOnInsert: {
          storeId: store._id,
          ownerUserId: store.userId,
          email: body.email.toLowerCase(),
        },
        $set: { name: body.name, phone: body.phone },
      },
      { upsert: true },
    );
    res.status(201).json({ ok: true });
  }),
);

const bookingBody = z.object({
  serviceId: z.string().optional(),
  name: z.string().min(1).max(160),
  email: z.string().email().max(200),
  requestedAt: z.string().datetime(),
  note: z.string().max(2000).optional(),
});

storeRouter.post(
  "/public/:slug/booking",
  requireAuth,
  validate({ body: bookingBody }),
  asyncHandler(async (req, res) => {
    const store = await StorePageModel.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!store || !store.published || !store.booking?.enabled) {
      throw ApiError.notFound("Booking is not available");
    }
    if (store.userId.equals(req.authUserId!)) {
      throw ApiError.businessRule("You cannot book your own store");
    }
    const body = req.body as z.infer<typeof bookingBody>;
    const service = (store.booking.services ?? []).find((s) => s.id === body.serviceId && s.active !== false);
    const priceUSD = Math.round((service?.priceUSD ?? 0) * 100) / 100;
    const serviceTitle = service?.title ?? store.booking.title ?? "Booking";

    const booking = await StoreBookingModel.create({
      storeId: store._id,
      ownerUserId: store.userId,
      buyerUserId: req.authUserId!,
      serviceId: service?.id,
      serviceTitle,
      durationMin: service?.durationMin ?? 30,
      priceUSD,
      name: body.name,
      email: body.email.toLowerCase(),
      requestedAt: new Date(body.requestedAt),
      note: body.note,
      paymentStatus: "none",
    });

    if (priceUSD > 0 && env.PAYMENT_MODE === "escrow") {
      try {
        await lockStoreBookingEscrow({
          buyerUserId: req.authUserId!,
          bookingId: booking._id,
          amountUSD: priceUSD,
          serviceTitle,
        });
        booking.paymentStatus = "held";
        await booking.save();
      } catch (err) {
        await StoreBookingModel.deleteOne({ _id: booking._id });
        throw err;
      }
    }

    res.status(201).json(booking.toObject());
  }),
);

storeRouter.get(
  "/l/:code",
  asyncHandler(async (req, res) => {
    const link = await ShortLinkModel.findOneAndUpdate(
      { code: req.params.code.toLowerCase() },
      { $inc: { clicks: 1 } },
    ).lean();
    if (!link) throw ApiError.notFound("Link not found");
    res.json({ targetUrl: link.targetUrl });
  }),
);

const heatmapBody = z.object({
  sessionId: z.string().min(8).max(64),
  type: z.enum(["click", "scroll", "session"]),
  click: z
    .object({
      kind: z.enum(["link", "product", "social", "view_all", "booking", "lead", "external"]),
      id: z.string().max(80).optional(),
      label: z.string().min(1).max(120),
    })
    .optional(),
  scrollMilestone: z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)]).optional(),
});

storeRouter.post(
  "/public/:slug/heatmap",
  validate({ body: heatmapBody }),
  asyncHandler(async (req, res) => {
    const store = await StorePageModel.findOne({ slug: req.params.slug.toLowerCase() }).lean();
    if (!store || !store.published) {
      res.json({ ok: true });
      return;
    }
    const body = req.body as z.infer<typeof heatmapBody>;
    if (body.type === "click" && !body.click) {
      throw ApiError.badRequest("click payload required");
    }
    if (body.type === "scroll" && body.scrollMilestone == null) {
      throw ApiError.badRequest("scrollMilestone required");
    }
    await recordStoreHeatmap(store._id, body, {
      ...geoFromRequest(req),
      device: deviceFromRequest(req),
    });
    res.json({ ok: true });
  }),
);

const viewBody = z.object({ sessionId: z.string().min(8).max(64).optional() });

storeRouter.post(
  "/public/:slug/view",
  validate({ body: viewBody }),
  asyncHandler(async (req, res) => {
    const store = await StorePageModel.findOne({ slug: req.params.slug.toLowerCase() });
    if (!store || !store.published) {
      res.json({ ok: true });
      return;
    }
    await StorePageModel.updateOne({ _id: store._id }, { $inc: { "stats.views": 1 } });
    await bumpDaily(store._id, "views");

    // Record a visitor session on view so locations + device data populate (not just on clicks/scroll).
    const { sessionId } = req.body as z.infer<typeof viewBody>;
    if (sessionId) {
      await recordStoreHeatmap(store._id, { sessionId, type: "session" }, {
        ...geoFromRequest(req),
        device: deviceFromRequest(req),
      });
    }
    res.json({ ok: true });
  }),
);

const clickBody = z.object({ linkId: z.string().min(1) });

storeRouter.post(
  "/public/:slug/click",
  validate({ body: clickBody }),
  asyncHandler(async (req, res) => {
    const { linkId } = req.body as z.infer<typeof clickBody>;
    const store = await StorePageModel.findOne({ slug: req.params.slug.toLowerCase() });
    if (!store || !store.published) {
      res.json({ ok: true });
      return;
    }
    const updated = await StorePageModel.updateOne(
      { _id: store._id, "links.id": linkId },
      { $inc: { "links.$.clicks": 1, "stats.clicks": 1 } },
    );
    if (updated.modifiedCount) await bumpDaily(store._id, "clicks");
    res.json({ ok: true });
  }),
);

/**
 * GET /public/:slug/out/:linkId
 * Tracking redirect: records the link click then 302-redirects to the destination URL.
 * Used by the adult gate (18+ warning) to pass traffic through bilwa before leaving to OnlyFans etc.
 */
storeRouter.get(
  "/public/:slug/out/:linkId",
  asyncHandler(async (req, res) => {
    const { slug, linkId } = req.params;
    const store = await StorePageModel.findOne({ slug: slug.toLowerCase() });

    // If store not found or not published, redirect to a safe fallback
    if (!store || !store.published) {
      res.status(302).redirect("/");
      return;
    }

    // Find the link
    const link = (store.links as Array<{ id: string; url?: string; active?: boolean }>).find(
      (l) => l.id === linkId,
    );

    // Record the click (fire-and-forget, don't block the redirect)
    void StorePageModel.updateOne(
      { _id: store._id, "links.id": linkId },
      { $inc: { "links.$.clicks": 1, "stats.clicks": 1 } },
    ).then((updated) => {
      if (updated.modifiedCount) void bumpDaily(store._id, "clicks");
    });

    const destination = link?.url;
    if (!destination || destination === "#" || destination.startsWith("locked")) {
      res.status(302).redirect("/");
      return;
    }

    // 302 redirect to destination — browser follows automatically
    res.setHeader("Cache-Control", "no-store");
    res.status(302).redirect(destination);
  }),
);

const shoutVisitorBody = z.object({ visitorId: z.string().min(8).max(80) });

const shoutCommentBody = z.object({
  text: z.string().min(1).max(500),
  authorName: z.string().max(80).optional(),
  visitorId: z.string().min(8).max(80).optional(),
});

const shoutLikeStatesBody = z.object({
  visitorId: z.string().min(8).max(80),
  linkIds: z.array(z.string().min(1)).max(50),
});

async function resolvePublishedStoreBySlug(slug: string) {
  const store = await StorePageModel.findOne({ slug: slug.toLowerCase() });
  if (!store || !store.published) return null;
  return store;
}

storeRouter.post(
  "/public/:slug/shouts/:linkId/view",
  validate({ body: shoutVisitorBody }),
  asyncHandler(async (req, res) => {
    const store = await resolvePublishedStoreBySlug(req.params.slug);
    if (!store) {
      res.json({ views: 0 });
      return;
    }
    await resolveStoreShout(store, req.params.linkId);
    const views = await recordShoutView(store._id, req.params.linkId);
    res.json({ views });
  }),
);

storeRouter.post(
  "/public/:slug/shouts/:linkId/like",
  validate({ body: shoutVisitorBody }),
  asyncHandler(async (req, res) => {
    const store = await resolvePublishedStoreBySlug(req.params.slug);
    if (!store) {
      res.json({ liked: false, likes: 0 });
      return;
    }
    await resolveStoreShout(store, req.params.linkId);
    const { visitorId } = req.body as z.infer<typeof shoutVisitorBody>;
    const result = await toggleShoutLike(store._id, req.params.linkId, visitorId);
    res.json(result);
  }),
);

storeRouter.post(
  "/public/:slug/shouts/:linkId/share",
  asyncHandler(async (req, res) => {
    const store = await resolvePublishedStoreBySlug(req.params.slug);
    if (!store) {
      res.json({ shares: 0 });
      return;
    }
    await resolveStoreShout(store, req.params.linkId);
    const shares = await recordShoutShare(store._id, req.params.linkId);
    res.json({ shares });
  }),
);

storeRouter.post(
  "/public/:slug/shouts/:linkId/reshare",
  asyncHandler(async (req, res) => {
    const store = await resolvePublishedStoreBySlug(req.params.slug);
    if (!store) {
      res.json({ reshares: 0 });
      return;
    }
    await resolveStoreShout(store, req.params.linkId);
    const reshares = await recordShoutReshare(store._id, req.params.linkId);
    res.json({ reshares });
  }),
);

storeRouter.get(
  "/public/:slug/shouts/:linkId/comments",
  asyncHandler(async (req, res) => {
    const store = await resolvePublishedStoreBySlug(req.params.slug);
    if (!store) {
      res.json({ data: [] });
      return;
    }
    await resolveStoreShout(store, req.params.linkId);
    const data = await listShoutComments(store._id, req.params.linkId);
    res.json({ data });
  }),
);

storeRouter.post(
  "/public/:slug/shouts/:linkId/comments",
  validate({ body: shoutCommentBody }),
  asyncHandler(async (req, res) => {
    const store = await resolvePublishedStoreBySlug(req.params.slug);
    if (!store) throw ApiError.notFound("Store not found");
    await resolveStoreShout(store, req.params.linkId);
    const body = req.body as z.infer<typeof shoutCommentBody>;
    const result = await addShoutComment(store._id, req.params.linkId, body);
    res.status(201).json(result);
  }),
);

storeRouter.post(
  "/public/:slug/shouts/like-states",
  validate({ body: shoutLikeStatesBody }),
  asyncHandler(async (req, res) => {
    const store = await resolvePublishedStoreBySlug(req.params.slug);
    if (!store) {
      res.json({ liked: {} });
      return;
    }
    const { visitorId, linkIds } = req.body as z.infer<typeof shoutLikeStatesBody>;
    const liked = await getShoutLikeStates(store._id, linkIds, visitorId);
    res.json({ liked });
  }),
);
