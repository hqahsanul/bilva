import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  rateLimit,
  requireAuth,
  requireRole,
  validate,
  BilvaLandingSectionModel,
  BilvaProductModel,
  BilvaCategoryModel,
  BILVA_LANDING_PAGE_KEYS,
  BILVA_LANDING_SECTION_TYPES,
} from "../lib/index.js";
import { LANDING_CONTENT_DEFAULTS } from "../lib/crm/landing-content-defaults.js";
import { importLandingMedia } from "../lib/crm/content-bootstrap.js";
import { notifyLandingRevalidate } from "../lib/crm/notify-landing-revalidate.js";
import { availableFilter } from "../lib/commerce/orders.js";
import { quoteProduct } from "../lib/crm/product-pricing.js";
import { loadStoredRates } from "../lib/crm/sync-metal-rates.js";
import { productHref } from "../lib/crm/product-href.js";
import { enqueueOutbox } from "../lib/queue/outbox.js";
import { readPublicCache, setPublicCacheHeaders, writePublicCache } from "../lib/cache/public-cache.js";

export const landingContentCrmRouter = Router();
export const landingContentPublicRouter = Router();
export const catalogProductsPublicRouter = Router();

landingContentPublicRouter.use(rateLimit({ bucket: "public-landing-content", windowSeconds: 60, max: 120 }));
catalogProductsPublicRouter.use(rateLimit({ bucket: "public-catalog", windowSeconds: 60, max: 120 }));

landingContentCrmRouter.use(requireAuth, requireRole("staff", "admin"));

function serializeSection(doc: {
  pub_id: string;
  pageKey: string;
  sectionKey: string;
  type: string;
  label: string;
  sortOrder: number;
  enabled: boolean;
  payload?: Record<string, unknown> | null;
  updatedAt?: Date;
}) {
  return {
    id: doc.pub_id,
    pageKey: doc.pageKey,
    sectionKey: doc.sectionKey,
    type: doc.type,
    label: doc.label,
    sortOrder: doc.sortOrder,
    enabled: doc.enabled,
    payload: doc.payload ?? {},
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

function formatInr(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

function productBlob(p: {
  publishTo?: string | null;
  sku?: string;
  name?: string | null;
  detailLine?: string | null;
  metalLine?: string | null;
  metal?: string | null;
  productType?: string | null;
  collectionName?: string | null;
  category?: string | null;
  purity?: string | null;
  thumb?: string | null;
  tags?: string[] | null;
}) {
  return [
    p.name,
    p.publishTo,
    p.sku,
    p.detailLine,
    p.metalLine,
    p.metal,
    p.productType,
    p.collectionName,
    p.category,
    p.purity,
    p.thumb,
    ...(p.tags ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function matchesCollection(
  p: {
    metal?: string | null;
    productType?: string | null;
    collectionName?: string | null;
    category?: string | null;
    name?: string | null;
    detailLine?: string | null;
    thumb?: string | null;
    tags?: string[] | null;
    featuredOnStorefront?: boolean | null;
    visibleInSearch?: boolean | null;
  },
  collection: string,
) {
  const blob = productBlob(p);
  switch (collection) {
    case "gold":
      return /\bgold\b/.test(blob) && !/\bsilver\b/.test(blob);
    case "silver":
      return /\bsilver\b/.test(blob);
    case "gifting":
      return /\bgift/.test(blob) || p.thumb === "gift";
    case "corporate":
      return /corporate/.test(blob);
    case "gemstones":
      return /gem|ruby|sapphire|emerald/.test(blob) || p.thumb === "gem";
    case "rudraksh":
      return /rudrak/.test(blob) || p.thumb === "rud";
    case "best-sellers":
      return p.featuredOnStorefront === true || /best seller/.test(blob);
    case "signature":
      return /signature/.test(blob);
    case "search":
      return p.visibleInSearch !== false;
    default:
      return true;
  }
}

function serializeProductCard(p: {
  sku: string;
  name: string;
  detailLine?: string | null;
  metalLine?: string | null;
  price: number;
  photos?: Array<{ url: string; isCover?: boolean | null; sortOrder?: number | null }>;
  purity?: string | null;
  metalWeightG?: number | null;
  finish?: string | null;
  design?: string | null;
  shape?: string | null;
  hallmarkRef?: string | null;
  shortDescription?: string | null;
  collectionName?: string | null;
  productType?: string | null;
  metal?: string | null;
  category?: string | null;
  tags?: string[] | null;
}) {
  const photos = [...(p.photos ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const cover = photos.find((x) => x.isCover) ?? photos[0];
  const subtitleParts = [
    p.metalLine || null,
    p.purity || null,
    p.metalWeightG != null ? `${p.metalWeightG} g` : null,
  ].filter(Boolean);
  return {
    sku: p.sku,
    title: p.name,
    subtitle: subtitleParts.join(" · ") || p.detailLine || "",
    price: formatInr(p.price),
    numericPrice: p.price,
    imageSrc: cover?.url || "/icon-192.png",
    imageAlt: p.name,
    description: p.shortDescription || "",
    href: productHref({
      sku: p.sku,
      productType: p.productType,
      collectionName: p.collectionName,
      category: p.category,
      metal: p.metal,
      tags: p.tags,
    }),
    metal: p.metal ?? "",
    purity: p.purity ?? "",
    weightG: p.metalWeightG ?? null,
    finish: p.finish ?? "",
    design: p.design ?? "",
    shape: p.shape ?? "",
    hallmark: p.hallmarkRef ?? "",
    productType: p.productType ?? "",
    category: p.category ?? "",
    collectionName: p.collectionName ?? "",
    tags: p.tags ?? [],
  };
}

landingContentPublicRouter.get(
  "/",
  validate({
    query: z.object({
      page: z.enum(BILVA_LANDING_PAGE_KEYS).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const page = (req.query as { page?: string }).page;
    const cacheKey = `landing:${page ?? "all"}`;
    const cached = await readPublicCache<unknown>(cacheKey);
    if (cached) {
      setPublicCacheHeaders(res);
      res.setHeader("X-Cache", "HIT");
      res.json(cached);
      return;
    }
    const filter: Record<string, unknown> = { enabled: true };
    if (page) filter.pageKey = page;
    const items = await BilvaLandingSectionModel.find(filter).sort({ pageKey: 1, sortOrder: 1, label: 1 }).lean();
    const body = {
      items: items.map(serializeSection),
      pages: [...BILVA_LANDING_PAGE_KEYS],
      types: [...BILVA_LANDING_SECTION_TYPES],
    };
    await writePublicCache(cacheKey, body);
    setPublicCacheHeaders(res);
    res.setHeader("X-Cache", "MISS");
    res.json(body);
  }),
);

catalogProductsPublicRouter.get(
  "/",
  validate({
    query: z.object({
      skus: z.string().optional(),
      collection: z.string().trim().max(40).optional(),
      q: z.string().trim().max(80).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const query = req.query as { skus?: string; collection?: string; q?: string };
    const skus = (query.skus ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);
    const collection = (query.collection ?? "").toLowerCase();
    const q = (query.q ?? "").trim().toLowerCase();
    const [rates, availability] = await Promise.all([loadStoredRates(), availableFilter()]);
    const filter = {
      ...availability,
      stock: { $gt: 0 },
      inStock: { $ne: false },
      ...(skus.length ? { sku: { $in: skus } } : {}),
      ...(q || collection === "search" ? { visibleInSearch: { $ne: false } } : {}),
    };
    const found = await BilvaProductModel.find(filter)
      .select("-pendingRevision")
      .sort({ featuredOnStorefront: -1, name: 1 })
      .lean();
    const bySku = new Map(found.map((p) => [p.sku, p]));
    const selected = skus.length
      ? skus.flatMap((s) => bySku.get(s) ?? [])
      : found.filter(
          (p) => (!collection || matchesCollection(p, collection)) && (!q || productBlob(p).includes(q)),
        );
    const items = selected.flatMap((p) => {
      const price = quoteProduct(p, rates)?.price;
      if (!price) return [];
      return [
        {
          ...serializeProductCard({ ...p, price }),
          categoryId: p.categoryId,
          stock: p.stock,
          description: p.shortDescription || p.detailLine,
          photos: (p.photos ?? []).map((photo) => photo.url),
          certificates: p.showCertificateOnPage
            ? (p.documents ?? []).filter((d) => d.status !== "Pending" && d.url).map((d) => ({ name: d.name, url: d.url }))
            : [],
        },
      ];
    });
    const categories = collection === "search" ? await BilvaCategoryModel.find({
      enabled: true, pub_id: availability.categoryId,
    }).select("pub_id name slug parentId -_id").sort({ sortOrder: 1, name: 1 }).lean() : undefined;
    const body = { items, categories };
    res.setHeader("Cache-Control", "no-store");
    res.json(body);
  }),
);

landingContentCrmRouter.get(
  "/",
  validate({
    query: z.object({
      page: z.enum(BILVA_LANDING_PAGE_KEYS).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const page = (req.query as { page?: string }).page;
    const filter: Record<string, unknown> = {};
    if (page) filter.pageKey = page;
    const items = await BilvaLandingSectionModel.find(filter).sort({ pageKey: 1, sortOrder: 1, label: 1 }).lean();
    res.json({
      items: items.map(serializeSection),
      pages: [...BILVA_LANDING_PAGE_KEYS],
      types: [...BILVA_LANDING_SECTION_TYPES],
    });
  }),
);

landingContentCrmRouter.post(
  "/seed",
  asyncHandler(async (_req, res) => {
    let created = 0;
    let skipped = 0;
    for (const def of LANDING_CONTENT_DEFAULTS) {
      const existing = await BilvaLandingSectionModel.findOne({
        pageKey: def.pageKey,
        sectionKey: def.sectionKey,
      }).lean();
      if (existing) {
        skipped += 1;
        continue;
      }
      await BilvaLandingSectionModel.create({
        pageKey: def.pageKey,
        sectionKey: def.sectionKey,
        type: def.type,
        label: def.label,
        sortOrder: def.sortOrder,
        enabled: true,
        payload: def.payload,
      });
      created += 1;
    }
    notifyLandingRevalidate();
    const items = await BilvaLandingSectionModel.find().sort({ pageKey: 1, sortOrder: 1 }).lean();
    res.status(201).json({
      ok: true,
      created,
      skipped,
      items: items.map(serializeSection),
    });
  }),
);

/** Upload `/images/...` from LANDING_ASSETS_DIR into MinIO and rewrite section + product URLs. */
landingContentCrmRouter.post(
  "/import-media",
  asyncHandler(async (_req, res) => {
    const result = await importLandingMedia();
    notifyLandingRevalidate();
    res.json({ ok: true, ...result });
  }),
);

landingContentCrmRouter.post(
  "/",
  validate({
    body: z.object({
      pageKey: z.enum(BILVA_LANDING_PAGE_KEYS),
      sectionKey: z.string().trim().min(1).max(80),
      type: z.enum(BILVA_LANDING_SECTION_TYPES),
      label: z.string().trim().min(1).max(120),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
      payload: z.record(z.unknown()).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      pageKey: (typeof BILVA_LANDING_PAGE_KEYS)[number];
      sectionKey: string;
      type: (typeof BILVA_LANDING_SECTION_TYPES)[number];
      label: string;
      sortOrder?: number;
      enabled?: boolean;
      payload?: Record<string, unknown>;
    };
    const sectionKey = body.sectionKey.toLowerCase().replace(/\s+/g, "-");
    const exists = await BilvaLandingSectionModel.findOne({
      pageKey: body.pageKey,
      sectionKey,
    }).lean();
    if (exists) throw ApiError.conflict("Section already exists for this page");
    const doc = await BilvaLandingSectionModel.create({
      pageKey: body.pageKey,
      sectionKey,
      type: body.type,
      label: body.label,
      sortOrder: body.sortOrder ?? 0,
      enabled: body.enabled ?? true,
      payload: body.payload ?? {},
    });
    notifyLandingRevalidate(body.pageKey);
    await enqueueOutbox({
      eventId: `content:${doc.pub_id}:${doc.updatedAt?.getTime() ?? Date.now()}`,
      kind: "content",
      aggregateId: doc.pub_id,
      payload: { pageKey: body.pageKey, sectionKey: doc.sectionKey },
    });
    res.status(201).json(serializeSection(doc.toObject()));
  }),
);

landingContentCrmRouter.patch(
  "/:id",
  validate({
    params: z.object({ id: z.string().min(1) }),
    body: z.object({
      label: z.string().trim().min(1).max(120).optional(),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
      payload: z.record(z.unknown()).optional(),
      type: z.enum(BILVA_LANDING_SECTION_TYPES).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
    const body = req.body as {
      label?: string;
      sortOrder?: number;
      enabled?: boolean;
      payload?: Record<string, unknown>;
      type?: (typeof BILVA_LANDING_SECTION_TYPES)[number];
    };
    const doc = await BilvaLandingSectionModel.findOne({ pub_id: id });
    if (!doc) throw ApiError.notFound("Section not found");
    if (body.label != null) doc.label = body.label;
    if (body.sortOrder != null) doc.sortOrder = body.sortOrder;
    if (body.enabled != null) doc.enabled = body.enabled;
    if (body.type != null) doc.type = body.type;
    if (body.payload != null) doc.payload = body.payload;
    await doc.save();
    notifyLandingRevalidate(doc.pageKey);
    await enqueueOutbox({
      eventId: `content:${doc.pub_id}:${doc.updatedAt?.getTime() ?? Date.now()}`,
      kind: "content",
      aggregateId: doc.pub_id,
      payload: { pageKey: doc.pageKey, sectionKey: doc.sectionKey },
    });
    res.json(serializeSection(doc.toObject()));
  }),
);

landingContentCrmRouter.get(
  "/:id",
  validate({ params: z.object({ id: z.string().min(1) }) }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
    const doc = await BilvaLandingSectionModel.findOne({ pub_id: id }).lean();
    if (!doc) throw ApiError.notFound("Section not found");
    res.json(serializeSection(doc));
  }),
);
