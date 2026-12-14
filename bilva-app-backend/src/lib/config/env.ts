import { z } from "zod";

const Schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SERVICE_NAME: z.string().default("bilva-app-backend"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  PORT: z.coerce.number().default(8410),

  /**
   * Payment flow mode:
   * - `escrow`: reserve budget from brand wallet; credit creator wallet on approval (current behavior)
   * - `direct`: no wallet/escrow; parties mark paid off-platform
   */
  PAYMENT_MODE: z.enum(["escrow", "direct"]).default("escrow"),

  JWT_ACCESS_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  JWT_ACCESS_TTL: z.coerce.number().default(900),
  JWT_REFRESH_TTL: z.coerce.number().default(60 * 60 * 24 * 30),
  /** Encrypts admin authenticator secrets at rest. Falls back to a key derived from JWT_ACCESS_SECRET. */
  MFA_ENCRYPTION_KEY: z.string().min(16).optional(),

  MONGO_URI: z.string().url().or(z.string().startsWith("mongodb")),
  MONGO_DB: z.string().default("bilwa_crm"),

  REDIS_URL: z.string().default("redis://localhost:8379"),

  RABBITMQ_URL: z.string().default("amqp://localhost:8567"),
  RABBITMQ_EXCHANGE: z.string().default("bilwa.events"),
  RABBITMQ_DLX: z.string().default("bilwa.events.dlx"),
  /** Comma-separated broker list. Compose sets `kafka:9092`; the host port is 8902. */
  KAFKA_BROKERS: z.string().default("localhost:8902"),
  KAFKA_CLIENT_ID: z.string().default(""),

  S3_ENDPOINT: z.string().optional(),
  /** Browser-reachable endpoint used to sign upload URLs when S3_ENDPOINT is a private host (e.g. `minio:9000`). */
  S3_PRESIGN_ENDPOINT: z.string().optional(),
  PAYMENT_PROVIDER: z.enum(["simulation", "manual"]).default(process.env.NODE_ENV==="development"?"simulation":"manual"),
  OTP_DELIVERY_URL: z.string().optional(),
  OTP_DELIVERY_TOKEN: z.string().optional(),
  OTP_LOCAL_DIR: z.string().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("bilwa"),
  S3_ACCESS_KEY_ID: z.string().optional().default(""),
  S3_SECRET_ACCESS_KEY: z.string().optional().default(""),
  S3_FORCE_PATH_STYLE: z
    .union([z.literal("true"), z.literal("false")])
    .default("false")
    .transform((v) => v === "true"),
  /** Public CDN/custom domain for uploaded files (e.g. https://media.bilva.com). */
  S3_PUBLIC_URL: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().url().optional(),
  ),
  /**
   * When true, bucket policy allows anonymous GetObject (needed for MinIO/local
   * so browser <img> tags can load `buildPublicUrl` links).
   * Omit to auto-enable when S3_ENDPOINT is set (MinIO).
   */
  S3_PUBLIC_READ: z.union([z.literal("true"), z.literal("false")]).optional(),
  /** Landing-page `public` folder; menu images under /images are copied into object storage on boot. */
  LANDING_ASSETS_DIR: z.string().min(1).optional(),

  /**
   * When set, CRM landing-content writes POST to this URL so Next can `revalidateTag`.
   * Example: http://landing:8000/api/revalidate
   */
  LANDING_REVALIDATE_URL: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().url().optional(),
  ),
  /** Shared secret for landing revalidate route (`x-revalidate-secret` / body.secret). */
  LANDING_REVALIDATE_SECRET: z.string().min(8).optional(),

  /**
   * Third-party metal rate JSON endpoint.
   * Expected body: `{ "rates": [{ "metal": "Gold"|"Silver", "purity": string, "ratePerGram": number, "currency"?: "INR" }] }`
   * When empty, the built-in dummy provider is used until a real URL is set.
   */
  METAL_RATE_PROVIDER_URL: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().url().optional(),
  ),
  /** How often the cron refreshes rates. Default 4 hours. */
  METAL_RATE_CRON_MS: z.coerce.number().int().positive().default(4 * 60 * 60 * 1000),
  /** When true (default), place-order refreshes rates from the provider before pricing. */
  METAL_RATE_FETCH_ON_ORDER: z
    .union([z.literal("true"), z.literal("false")])
    .default("true")
    .transform((v) => v === "true"),

  CORS_ORIGIN: z.string().default("*"),
  RATE_LIMIT_DISABLED: z
    .union([z.literal("true"), z.literal("false")])
    .default("false")
    .transform((v) => v === "true"),

  /** Comma-separated user IDs (`usr_…`) allowed to access `/v1/admin/*`. */
  ADMIN_USER_IDS: z
    .string()
    .optional()
    .transform((s) =>
      (s ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),

  ENABLE_SCHEDULER: z
    .union([z.literal("true"), z.literal("false")])
    .default("false")
    .transform((v) => v === "true"),

  /** Comment intelligence analysis interval. Defaults to 30 minutes. */
  COMMENT_INTELLIGENCE_INTERVAL_MS: z.coerce.number().int().positive().default(30 * 60 * 1000),

  /** When false, ticket checkout uses wallet ledger only. */
  PSP_ENABLED: z
    .union([z.literal("true"), z.literal("false")])
    .default("false")
    .transform((v) => v === "true"),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  /** Dodo Payments — Linkme creator subscription billing. */
  DODO_PAYMENTS_API_KEY: z.string().optional(),
  DODO_PAYMENTS_API_BASE: z.string().default("https://test.dodopayments.com"),
  DODO_WEBHOOK_SECRET: z.string().optional(),
  /** Default $5/m Linkme plan product id in Dodo dashboard. */
  DODO_LINKME_PRODUCT_ID_DEFAULT: z.string().optional(),
  /** India $2/m Linkme plan product id in Dodo dashboard. */
  DODO_LINKME_PRODUCT_ID_INDIA: z.string().optional(),
  /**
   * When false, ticket checkout never opens Stripe — demo confirm flow only (`POST …/checkout/:id/confirm`),
   * even if STRIPE_SECRET_KEY is set. When true (default), Stripe is used when the key is present.
   */
  PSP_USE_STRIPE_CHECKOUT: z
    .union([z.literal("true"), z.literal("false")])
    .default("true")
    .transform((v) => v === "true"),
  /** Used for Stripe success/cancel URLs, agency invite links, email CTAs, and report links. */
  APP_PUBLIC_URL: z.string().default("https://bilva.com"),
  /** Optional storefront / CRM web app URL. */
  LINKME_PUBLIC_URL: z.string().default("http://localhost:8001"),

  /** When true (default: true), all stores have free subscription and no subscription payment is required. */
  STORE_FREE_MODE: z
    .union([z.literal("true"), z.literal("false")])
    .default("true")
    .transform((v) => v === "true"),

  STORE_SUBSCRIPTION_FREE: z
    .union([z.literal("true"), z.literal("false")])
    .default("true")
    .transform((v) => v === "true"),

  PINECONE_API_KEY: z.string().optional(),
  PINECONE_INDEX: z.string().default("bilva-knowledge"),

  /** Optional `usr_…` wallet that receives agency commission fees from campaign payouts. */
  PLATFORM_FEE_USER_ID: z.string().optional(),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),

  /** Resend — transactional email (global dashboard template). */
  RESEND_API_KEY: z.string().optional(),
  /** Template id or alias from Resend console (must be published). */
  RESEND_TEMPLATE_ID: z.string().optional(),
  RESEND_FROM: z.string().optional(),
  /**
   * When true, OTP / verification emails are queued via Resend.
   * When false, emails are skipped — codes are logged and returned as `devCode`.
   */
  SEND_OTP_EMAIL: z
    .union([z.literal("true"), z.literal("false")])
    .default("true")
    .transform((v) => v === "true"),
  /**
   * Fixed sign-in code used only while email/OTP delivery is off.
   * Ignored once SEND_OTP_EMAIL is true or OTP_DELIVERY_URL is set.
   */
  CUSTOMER_STATIC_OTP: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim() ?? "";
      return /^\d{6}$/.test(trimmed) ? trimmed : undefined;
    }),

  /** Optional — enables AI-enhanced brand sentiment in analytics. */
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),

  /** OpenRouter — AI advisor for Linkme/store, viral trend radar, and social listening. */
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().optional(),
  /** OpenCode Zen OpenAI-compatible gateway for audience summaries. */
  OPENCODE_API_KEY: z.string().optional(),
  OPENCODE_MODEL: z.string().default("deepseek-v4-flash"),
  OPENCODE_BASE_URL: z.string().default("https://opencode.ai/zen/v1"),

  /** Google Gemini AI Key & Model */
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-1.5-flash"),

  /** Groq AI Key */
  GROQ_API_KEY: z.string().optional(),

  /* ----------------- Social listening engine (Brand24-style) ----------------- */
  /**
   * When true (default), connectors without configured keys fall back to dummy
   * reference data so the dashboard is always populated in dev. Set "false" in
   * production to only use connectors that are actually configured.
   */
  SOCIAL_LISTENING_USE_DUMMY: z
    .union([z.literal("true"), z.literal("false")])
    .default("true")
    .transform((v) => v === "true"),

  /** Tier 0 — YouTube Data API v3 key (free quota). Reddit/News/Wikipedia need no key. */
  YOUTUBE_API_KEY: z.string().optional(),

  /**
   * Linkme store follower stats — third-party profile-stats provider (runs in main-service).
   * POST {base}/profile  Body: { platform, handle }  Response: { followers: number }
   */
  LINKME_SOCIAL_FOLLOWERS_API_BASE: z.string().optional(),
  LINKME_SOCIAL_FOLLOWERS_API_KEY: z.string().optional(),
  LINKME_SOCIAL_FOLLOWERS_USE_DUMMY: z
    .union([z.literal("true"), z.literal("false")])
    .default("false")
    .transform((v) => v === "true"),

  /** 3rd-party mentions/social-listening provider (your primary provider). */
  SOCIAL_PROVIDER_URL: z.string().optional(),
  SOCIAL_PROVIDER_API_KEY: z.string().optional(),

  /** Internet scraping provider #1 (e.g. SERP / news / blogs). */
  SCRAPER_ONE_URL: z.string().optional(),
  SCRAPER_ONE_API_KEY: z.string().optional(),

  /** Internet scraping provider #2 (e.g. short-form video / social scraping). */
  SCRAPER_TWO_URL: z.string().optional(),
  SCRAPER_TWO_API_KEY: z.string().optional(),

  /** Meta / Facebook app — login, webhooks, Graph API subscriptions */
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  /** Instagram app — Business Login OAuth for store auto-DM (separate ID in Meta console) */
  META_INSTAGRAM_APP_ID: z.string().optional(),
  META_INSTAGRAM_APP_SECRET: z.string().optional(),
  META_GRAPH_API_VERSION: z.string().default("v21.0"),
  META_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  /** Public base URL of main-service (OAuth callback + Meta webhooks). Defaults to http://localhost:PORT */
  META_API_PUBLIC_URL: z.string().optional(),
  /** Override OAuth redirect URI (defaults to ${META_API_PUBLIC_URL}/v1/store/me/instagram/oauth/callback) */
  META_OAUTH_REDIRECT_URI: z.string().optional(),
  /** Facebook Login for Business config id — enables page picker in creator Facebook OAuth */
  META_FACEBOOK_LOGIN_CONFIG_ID: z.string().optional(),
  /**
   * Optional single-account shortcut: connect IG using env tokens instead of per-user OAuth.
   * Useful for dev or single-tenant Linkme deployments.
   */
  META_PAGE_ACCESS_TOKEN: z.string().optional(),
  META_PAGE_ID: z.string().optional(),
  META_INSTAGRAM_ACCOUNT_ID: z.string().optional(),
  META_INSTAGRAM_USERNAME: z.string().optional(),

  /**
   * Viral Trend Radar — measured trend signals endpoint (intelligence-service
   * `/v1/trends`). When set, the radar grounds its scores on real velocity /
   * hashtags / sounds / search-volume growth instead of pure heuristics.
   */
  TREND_SIGNALS_URL: z.string().optional(),
  TREND_SIGNALS_API_KEY: z.string().optional(),

  /** Intelligence Service URL & API Key (for Instagram profile scraper / enrichment) */
  INTELLIGENCE_SERVICE_URL: z.string().optional(),
  INTELLIGENCE_API_KEY: z.string().optional(),


  /** Google OAuth — platform login + YouTube creator connect */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_LOGIN_REDIRECT_URI: z.string().optional(),
  GOOGLE_YOUTUBE_REDIRECT_URI: z.string().optional(),

  /** Google Geocoding API — address search (Gifted listings, etc.) */
  GOOGLE_MAPS_GEOCODING_API_KEY: z.string().optional(),

  /** Mapbox — geocoding fallback + optional map tiles */
  MAPBOX_ACCESS_TOKEN: z.string().optional(),

  /** X (Twitter) OAuth 2.0 — creator social connect */
  TWITTER_CLIENT_ID: z.string().optional(),
  TWITTER_CLIENT_SECRET: z.string().optional(),
  TWITTER_OAUTH_REDIRECT_URI: z.string().optional(),

  TWITCH_CLIENT_ID: z.string().optional(),
  TWITCH_CLIENT_SECRET: z.string().optional(),
  TWITCH_REDIRECT_URI: z.string().optional(),
  TWITCH_OAUTH_REDIRECT_URI: z.string().optional(),

  /** Razorpay */
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),

  /** CurrencyBeacon FX (USD/EUR/GBP → INR for Razorpay charges) */
  CURRENCYBEACON_API_KEY: z.string().optional(),

  /** Cashfree */
  CASHFREE_APP_ID: z.string().optional(),
  CASHFREE_SECRET_KEY: z.string().optional(),
  CASHFREE_ENVIRONMENT: z.enum(["SANDBOX", "PRODUCTION"]).default("SANDBOX"),
});

export type Env = z.infer<typeof Schema>;

let cached: Env | null = null;

export const loadEnv = (): Env => {
  if (cached) return cached;
  const parsed = Schema.safeParse(process.env);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error("Invalid environment configuration", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid env");
  }
  cached = parsed.data;
  if (
    cached.NODE_ENV === "production" &&
    /localhost|127\.0\.0\.1/i.test(cached.APP_PUBLIC_URL)
  ) {
    // eslint-disable-next-line no-console
    console.warn(
      `[bilva-crm] APP_PUBLIC_URL points at localhost in production (${cached.APP_PUBLIC_URL}). Set a public URL.`,
    );
  }
  return cached;
};

export const env = new Proxy({} as Env, {
  get(_t, prop: string) {
    return loadEnv()[prop as keyof Env];
  },
});
