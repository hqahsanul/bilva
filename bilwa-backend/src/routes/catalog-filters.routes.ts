import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  rateLimit,
  requireAuth,
  requireRole,
  validate,
  BilwaCatalogFilterModel,
  BILWA_FILTER_SURFACES,
  BILWA_FILTER_OPTION_TYPES,
} from "../lib/index.js";
import { CATALOG_FILTER_DEFAULTS } from "../lib/crm/catalog-filter-defaults.js";
import { slugify } from "../lib/crm/format.js";
import {
  readPublicCache,
  setPublicCacheHeaders,
  writePublicCache,
  bustPublicCache,
} from "../lib/cache/public-cache.js";

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const catalogFiltersCrmRouter = Router();
export const catalogFiltersPublicRouter = Router();

catalogFiltersPublicRouter.use(
  rateLimit({ bucket: "public-catalog-filters", windowSeconds: 60, max: 120 }),
);

catalogFiltersCrmRouter.use(requireAuth, requireRole("staff", "admin"));

function serializeGroup(doc: {
  pub_id: string;
  surface: string;
  key: string;
  label: string;
  type: string;
  note?: string | null;
  sortOrder: number;
  enabled: boolean;
  options?: Array<{
    optionId: string;
    label: string;
    color?: string | null;
    sortOrder: number;
    enabled: boolean;
  }>;
  updatedAt?: Date;
}) {
  const options = [...(doc.options ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    id: doc.pub_id,
    surface: doc.surface,
    key: doc.key,
    label: doc.label,
    type: doc.type,
    note: doc.note ?? "",
    sortOrder: doc.sortOrder,
    enabled: doc.enabled,
    options: options.map((o) => ({
      id: o.optionId,
      label: o.label,
      ...(o.color ? { color: o.color } : {}),
      sortOrder: o.sortOrder,
      enabled: o.enabled,
    })),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
  };
}

function serializePublic(doc: Parameters<typeof serializeGroup>[0]) {
  const full = serializeGroup(doc);
  return {
    id: full.id,
    surface: full.surface,
    key: full.key,
    label: full.label,
    type: full.type,
    note: full.note,
    sortOrder: full.sortOrder,
    options: full.options
      .filter((o) => o.enabled)
      .map((o) => ({ id: o.id, label: o.label, color: o.color, sortOrder: o.sortOrder })),
  };
}

catalogFiltersPublicRouter.get(
  "/",
  validate({
    query: z.object({
      surface: z.enum(BILWA_FILTER_SURFACES).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const surface = (req.query as { surface?: string }).surface;
    const cacheKey = `filters:${surface ?? "all"}`;
    const cached = await readPublicCache<unknown>(cacheKey);
    if (cached) {
      setPublicCacheHeaders(res);
      res.setHeader("X-Cache", "HIT");
      res.json(cached);
      return;
    }
    const filter: Record<string, unknown> = { enabled: true };
    if (surface) filter.surface = surface;
    const items = await BilwaCatalogFilterModel.find(filter)
      .sort({ sortOrder: 1, label: 1 })
      .lean();
    const body = {
      items: items.map(serializePublic),
      surfaces: [...BILWA_FILTER_SURFACES],
    };
    await writePublicCache(cacheKey, body);
    setPublicCacheHeaders(res);
    res.setHeader("X-Cache", "MISS");
    res.json(body);
  }),
);

catalogFiltersCrmRouter.get(
  "/",
  validate({
    query: z.object({
      surface: z.enum(BILWA_FILTER_SURFACES).optional(),
      includeDisabled: z
        .union([z.literal("true"), z.literal("false"), z.boolean()])
        .optional()
        .transform((v) => v === true || v === "true"),
    }),
  }),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as { surface?: string; includeDisabled?: boolean };
    const filter: Record<string, unknown> = {};
    if (query.surface) filter.surface = query.surface;
    if (!query.includeDisabled) filter.enabled = true;
    // Admin list always shows disabled when includeDisabled is true; default show all for CRM
    const adminFilter: Record<string, unknown> = {};
    if (query.surface) adminFilter.surface = query.surface;
    const items = await BilwaCatalogFilterModel.find(adminFilter)
      .sort({ surface: 1, sortOrder: 1, label: 1 })
      .lean();
    res.json({
      items: items.map(serializeGroup),
      surfaces: [...BILWA_FILTER_SURFACES],
    });
  }),
);

const groupBody = z.object({
  surface: z.enum(BILWA_FILTER_SURFACES),
  key: z.string().min(1).max(64),
  label: z.string().min(1).max(120),
  type: z.enum(BILWA_FILTER_OPTION_TYPES).optional(),
  note: z.string().max(500).optional(),
  sortOrder: z.number().int().optional(),
  enabled: z.boolean().optional(),
  options: z
    .array(
      z.object({
        id: z.string().min(1).optional(),
        label: z.string().min(1),
        color: hexColor.optional(),
        sortOrder: z.number().int().optional(),
        enabled: z.boolean().optional(),
      }),
    )
    .optional(),
});

catalogFiltersCrmRouter.post(
  "/",
  validate({ body: groupBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof groupBody>;
    const key = slugify(body.key) || body.key.toLowerCase();
    const exists = await BilwaCatalogFilterModel.findOne({ surface: body.surface, key }).lean();
    if (exists) throw ApiError.conflict("Filter group already exists for this surface");

    const options = (body.options ?? []).map((o, i) => ({
      optionId: o.id || slugify(o.label) || `opt-${i + 1}`,
      label: o.label,
      color: o.color,
      sortOrder: o.sortOrder ?? i,
      enabled: o.enabled ?? true,
    }));

    const created = await BilwaCatalogFilterModel.create({
      surface: body.surface,
      key,
      label: body.label,
      type: body.type ?? "checkbox",
      note: body.note ?? "",
      sortOrder: body.sortOrder ?? 0,
      enabled: body.enabled ?? true,
      options,
    });
    void bustPublicCache("filters:");
    res.status(201).json(serializeGroup(created.toObject()));
  }),
);

catalogFiltersCrmRouter.patch(
  "/:id",
  validate({
    body: z.object({
      label: z.string().min(1).max(120).optional(),
      type: z.enum(BILWA_FILTER_OPTION_TYPES).optional(),
      note: z.string().max(500).optional().nullable(),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
      options: z
        .array(
          z.object({
            id: z.string().min(1),
            label: z.string().min(1),
            color: hexColor.optional(),
            sortOrder: z.number().int().optional(),
            enabled: z.boolean().optional(),
          }),
        )
        .optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const group = await BilwaCatalogFilterModel.findOne({ pub_id: String(req.params.id) });
    if (!group) throw ApiError.notFound("Filter group not found");
    const body = req.body as {
      label?: string;
      type?: (typeof BILWA_FILTER_OPTION_TYPES)[number];
      note?: string | null;
      sortOrder?: number;
      enabled?: boolean;
      options?: Array<{ id: string; label: string; color?: string; sortOrder?: number; enabled?: boolean }>;
    };
    if (body.label != null) group.label = body.label;
    if (body.type != null) group.type = body.type;
    if (body.note !== undefined) group.note = body.note ?? "";
    if (body.sortOrder != null) group.sortOrder = body.sortOrder;
    if (body.enabled != null) group.enabled = body.enabled;
    if (body.options != null) {
      group.set(
        "options",
        body.options.map((o, i) => ({
          optionId: o.id,
          label: o.label,
          color: o.color,
          sortOrder: o.sortOrder ?? i,
          enabled: o.enabled ?? true,
        })),
      );
    }
    await group.save();
    void bustPublicCache("filters:");
    res.json(serializeGroup(group.toObject()));
  }),
);

catalogFiltersCrmRouter.post(
  "/:id/options",
  validate({
    body: z.object({
      id: z.string().min(1).optional(),
      label: z.string().min(1),
      color: hexColor.optional(),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const group = await BilwaCatalogFilterModel.findOne({ pub_id: String(req.params.id) });
    if (!group) throw ApiError.notFound("Filter group not found");
    const body = req.body as {
      id?: string;
      label: string;
      color?: string;
      sortOrder?: number;
      enabled?: boolean;
    };
    const optionId = body.id || slugify(body.label);
    if (group.options.some((o) => o.optionId === optionId)) {
      throw ApiError.conflict("Option id already exists in this group");
    }
    const sortOrder = body.sortOrder ?? group.options.length;
    group.options.push({
      optionId,
      label: body.label,
      color: body.color,
      sortOrder,
      enabled: body.enabled ?? true,
    });
    await group.save();
    void bustPublicCache("filters:");
    res.status(201).json(serializeGroup(group.toObject()));
  }),
);

catalogFiltersCrmRouter.patch(
  "/:id/options/:optionId",
  validate({
    body: z.object({
      label: z.string().min(1).optional(),
      color: hexColor.nullable().optional(),
      sortOrder: z.number().int().optional(),
      enabled: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const group = await BilwaCatalogFilterModel.findOne({ pub_id: String(req.params.id) });
    if (!group) throw ApiError.notFound("Filter group not found");
    const option = group.options.find((o) => o.optionId === String(req.params.optionId));
    if (!option) throw ApiError.notFound("Filter option not found");
    const body = req.body as {
      label?: string;
      color?: string | null;
      sortOrder?: number;
      enabled?: boolean;
    };
    if (body.label != null) option.label = body.label;
    if (body.color !== undefined) option.color = body.color ?? undefined;
    if (body.sortOrder != null) option.sortOrder = body.sortOrder;
    if (body.enabled != null) option.enabled = body.enabled;
    await group.save();
    void bustPublicCache("filters:");
    res.json(serializeGroup(group.toObject()));
  }),
);

catalogFiltersCrmRouter.post(
  "/seed",
  asyncHandler(async (_req, res) => {
    let created = 0;
    let skipped = 0;
    for (const def of CATALOG_FILTER_DEFAULTS) {
      const result = await BilwaCatalogFilterModel.updateOne(
        { surface: def.surface, key: def.key },
        {
          $setOnInsert: {
            surface: def.surface,
            key: def.key,
            label: def.label,
            type: def.type ?? "checkbox",
            note: def.note ?? "",
            sortOrder: def.sortOrder,
            enabled: true,
            options: def.options.map((o) => ({ ...o, enabled: true })),
          },
        },
        { upsert: true },
      );
      if (result.upsertedCount) created += 1;
      else skipped += 1;
    }
    const items = await BilwaCatalogFilterModel.find({})
      .sort({ surface: 1, sortOrder: 1 })
      .lean();
    res.json({
      ok: true,
      created,
      skipped,
      items: items.map(serializeGroup),
    });
  }),
);
