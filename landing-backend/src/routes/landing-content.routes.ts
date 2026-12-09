import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  requireAuth,
  requireRole,
  validate,
  BilwaLandingSectionModel,
  BilwaProductModel,
  BILWA_LANDING_PAGE_KEYS,
  BILWA_LANDING_SECTION_TYPES,
} from "../lib/index.js";
import { LANDING_CONTENT_DEFAULTS } from "../lib/crm/landing-content-defaults.js";
import {
  ensureLandingStorefrontProducts,
  importLandingMedia,
} from "../lib/crm/content-bootstrap.js";
import { notifyLandingRevalidate } from "../lib/crm/notify-landing-revalidate.js";

export const landingContentCrmRouter = Router();
export const landingContentPublicRouter = Router();
export const catalogProductsPublicRouter = Router();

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
    maximumFractionDigits: 0,
  }).format(n);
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
  collectionName?: string | null;
  productType?: string | null;
}) {
  const photos = [...(p.photos ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );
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
    imageSrc: cover?.url || "/images/bilva/bestseller-gold-coin-master.webp",
    imageAlt: p.name,
    href: productHref(p),
  };
}

function productHref(p: {
  collectionName?: string | null;
  productType?: string | null;
  sku: string;
}) {
  const type = (p.productType || p.collectionName || "").toLowerCase();
  if (type.includes("silver")) return `/gold-silver/lakshmi-silver-coin?sku=${encodeURIComponent(p.sku)}`;
  if (type.includes("rudrak")) return `/rudraksh/five-mukhi?sku=${encodeURIComponent(p.sku)}`;
  if (type.includes("gem")) return `/gemstones?sku=${encodeURIComponent(p.sku)}`;
  return `/gold-silver/lakshmi-gold-coin?sku=${encodeURIComponent(p.sku)}`;
}

landingContentPublicRouter.get(
  "/",
  validate({
    query: z.object({
      page: z.enum(BILWA_LANDING_PAGE_KEYS).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const page = (req.query as { page?: string }).page;
    const filter: Record<string, unknown> = { enabled: true };
    if (page) filter.pageKey = page;
    const items = await BilwaLandingSectionModel.find(filter)
      .sort({ pageKey: 1, sortOrder: 1, label: 1 })
      .lean();
    res.json({
      items: items.map(serializeSection),
      pages: [...BILWA_LANDING_PAGE_KEYS],
      types: [...BILWA_LANDING_SECTION_TYPES],
    });
  }),
);

catalogProductsPublicRouter.get(
  "/",
  validate({
    query: z.object({
      skus: z.string().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const raw = (req.query as { skus?: string }).skus ?? "";
    const skus = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);
    if (!skus.length) {
      res.json({ items: [] });
      return;
    }
    const found = await BilwaProductModel.find({
      sku: { $in: skus },
      status: "Published",
    }).lean();
    const bySku = new Map(found.map((p) => [p.sku, p]));
    const items = skus
      .map((sku) => bySku.get(sku))
      .filter(Boolean)
      .map((p) => serializeProductCard(p!));
    res.json({ items });
  }),
);

landingContentCrmRouter.get(
  "/",
  validate({
    query: z.object({
      page: z.enum(BILWA_LANDING_PAGE_KEYS).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const page = (req.query as { page?: string }).page;
    const filter: Record<string, unknown> = {};
    if (page) filter.pageKey = page;
    const items = await BilwaLandingSectionModel.find(filter)
      .sort({ pageKey: 1, sortOrder: 1, label: 1 })
      .lean();
    res.json({
      items: items.map(serializeSection),
      pages: [...BILWA_LANDING_PAGE_KEYS],
      types: [...BILWA_LANDING_SECTION_TYPES],
    });
  }),
);

landingContentCrmRouter.post(
  "/seed",
  asyncHandler(async (_req, res) => {
    let created = 0;
    let skipped = 0;
    for (const def of LANDING_CONTENT_DEFAULTS) {
      const existing = await BilwaLandingSectionModel.findOne({
        pageKey: def.pageKey,
        sectionKey: def.sectionKey,
      }).lean();
      if (existing) {
        skipped += 1;
        continue;
      }
      await BilwaLandingSectionModel.create({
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
    await ensureLandingStorefrontProducts();
    notifyLandingRevalidate();
    const items = await BilwaLandingSectionModel.find()
      .sort({ pageKey: 1, sortOrder: 1 })
      .lean();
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
      pageKey: z.enum(BILWA_LANDING_PAGE_KEYS),
      sectionKey: z.string().trim().min(1).max(80),
      type: z.enum(BILWA_LANDING_SECTION_TYPES),
      label: z.string().trim().min(1).max(120),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
      payload: z.record(z.unknown()).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      pageKey: (typeof BILWA_LANDING_PAGE_KEYS)[number];
      sectionKey: string;
      type: (typeof BILWA_LANDING_SECTION_TYPES)[number];
      label: string;
      sortOrder?: number;
      enabled?: boolean;
      payload?: Record<string, unknown>;
    };
    const sectionKey = body.sectionKey.toLowerCase().replace(/\s+/g, "-");
    const exists = await BilwaLandingSectionModel.findOne({
      pageKey: body.pageKey,
      sectionKey,
    }).lean();
    if (exists) throw ApiError.conflict("Section already exists for this page");
    const doc = await BilwaLandingSectionModel.create({
      pageKey: body.pageKey,
      sectionKey,
      type: body.type,
      label: body.label,
      sortOrder: body.sortOrder ?? 0,
      enabled: body.enabled ?? true,
      payload: body.payload ?? {},
    });
    notifyLandingRevalidate(body.pageKey);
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
      type: z.enum(BILWA_LANDING_SECTION_TYPES).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
    const body = req.body as {
      label?: string;
      sortOrder?: number;
      enabled?: boolean;
      payload?: Record<string, unknown>;
      type?: (typeof BILWA_LANDING_SECTION_TYPES)[number];
    };
    const doc = await BilwaLandingSectionModel.findOne({ pub_id: id });
    if (!doc) throw ApiError.notFound("Section not found");
    if (body.label != null) doc.label = body.label;
    if (body.sortOrder != null) doc.sortOrder = body.sortOrder;
    if (body.enabled != null) doc.enabled = body.enabled;
    if (body.type != null) doc.type = body.type;
    if (body.payload != null) doc.payload = body.payload;
    await doc.save();
    notifyLandingRevalidate(doc.pageKey);
    res.json(serializeSection(doc.toObject()));
  }),
);

landingContentCrmRouter.get(
  "/:id",
  validate({ params: z.object({ id: z.string().min(1) }) }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as { id: string };
    const doc = await BilwaLandingSectionModel.findOne({ pub_id: id }).lean();
    if (!doc) throw ApiError.notFound("Section not found");
    res.json(serializeSection(doc));
  }),
);
