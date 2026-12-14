import { promises as fs } from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { BilvaCatalogFilterModel } from "../models/bilva-catalog-filter.model.js";
import { BilvaLandingSectionModel } from "../models/bilva-landing-section.model.js";
import { BilvaCategoryModel } from "../models/bilva-category.model.js";
import { BilvaProductModel } from "../models/bilva-product.model.js";
import { FileModel } from "../models/file.model.js";
import { buildPublicUrl, putObject } from "../storage/s3.js";
import { CATALOG_FILTER_DEFAULTS } from "./catalog-filter-defaults.js";
import { LANDING_CONTENT_DEFAULTS } from "./landing-content-defaults.js";
import {
  HOME_BEST_SELLER_SKUS,
  HOME_SIGNATURE_FEATURED_SKU,
  HOME_SIGNATURE_SKUS,
  LANDING_STOREFRONT_PRODUCTS,
} from "./landing-storefront-seed.js";
import { NAV_ANNOUNCEMENT_DEFAULT, NAV_MENU_DEFAULT } from "./nav-menu-default.js";

/** Insert any missing landing sections and filter groups. Existing CRM edits are never overwritten. */
export async function ensureContentDefaults() {
  let sections = 0;
  for (const def of LANDING_CONTENT_DEFAULTS) {
    const result = await BilvaLandingSectionModel.updateOne(
      { pageKey: def.pageKey, sectionKey: def.sectionKey },
      {
        $setOnInsert: {
          pageKey: def.pageKey,
          sectionKey: def.sectionKey,
          type: def.type,
          label: def.label,
          sortOrder: def.sortOrder,
          enabled: true,
          payload: def.payload,
        },
      },
      { upsert: true },
    );
    sections += result.upsertedCount;
  }

  // Menus seeded before the full mega-menu existed only had `primaryLinks`.
  const nav = await BilvaLandingSectionModel.findOne({ pageKey: "global", sectionKey: "nav" });
  const navPayload = (nav?.payload ?? {}) as Record<string, unknown>;
  if (nav && !Array.isArray(navPayload["menu"])) {
    nav.payload = {
      ...navPayload,
      announcement: navPayload["announcement"] ?? NAV_ANNOUNCEMENT_DEFAULT,
      menu: NAV_MENU_DEFAULT,
    };
    nav.markModified("payload");
    await nav.save();
    logger.info("content bootstrap: upgraded nav to full menu");
  }

  // Point the Corporate Gifting menu item at the signature page.
  const menu = navPayload["menu"] ?? (nav?.payload as Record<string, unknown> | undefined)?.["menu"];
  if (nav && Array.isArray(menu)) {
    let changed = false;
    const retarget = (link: unknown) => {
      if (!link || typeof link !== "object") return;
      const row = link as { label?: unknown; href?: unknown };
      const label = typeof row.label === "string" ? row.label.toLowerCase() : "";
      if (label.includes("corporate") && row.href === "/corporate-gifting") {
        row.href = "/corporate-gifting/signature";
        changed = true;
      }
    };
    for (const item of menu) {
      retarget(item);
      if (item && typeof item === "object" && Array.isArray((item as { bottomLinks?: unknown }).bottomLinks)) {
        for (const link of (item as { bottomLinks: unknown[] }).bottomLinks) retarget(link);
      }
      if (item && typeof item === "object" && Array.isArray((item as { columns?: unknown[] }).columns)) {
        for (const col of (item as { columns: unknown[] }).columns) {
          if (!col || typeof col !== "object") continue;
          const groups = (col as { chipGroups?: unknown[] }).chipGroups;
          if (!Array.isArray(groups)) continue;
          for (const group of groups) {
            if (!group || typeof group !== "object") continue;
            const label =
              typeof (group as { label?: unknown }).label === "string"
                ? String((group as { label: string }).label).toLowerCase()
                : "";
            const chips = (group as { chips?: unknown[] }).chips;
            if (label.includes("silver") && Array.isArray(chips) && chips.length > 4) {
              (group as { chips: unknown[] }).chips = chips.slice(0, 4);
              changed = true;
            }
          }
        }
      }
    }
    if (changed) {
      nav.payload = { ...(nav.payload as object), menu };
      nav.markModified("payload");
      await nav.save();
      logger.info("content bootstrap: nav menu links and silver weights updated");
    }
  }


  let filters = 0;
  for (const def of CATALOG_FILTER_DEFAULTS) {
    const result = await BilvaCatalogFilterModel.updateOne(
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
    filters += result.upsertedCount;
  }

  if (sections || filters) logger.info("content bootstrap: defaults inserted", { sections, filters });
}

/** One-time fill for shelves that were seeded with empty productSkus. */
async function fillEmptyHomeShelfSkus() {
  const upgrades: Array<{
    sectionKey: string;
    skus: readonly string[];
    featuredSku?: string;
  }> = [
    { sectionKey: "best-sellers", skus: HOME_BEST_SELLER_SKUS },
    {
      sectionKey: "signature",
      skus: HOME_SIGNATURE_SKUS,
      featuredSku: HOME_SIGNATURE_FEATURED_SKU,
    },
  ];

  for (const upgrade of upgrades) {
    const doc = await BilvaLandingSectionModel.findOne({
      pageKey: "home",
      sectionKey: upgrade.sectionKey,
    });
    if (!doc) continue;
    const payload = { ...(doc.payload as Record<string, unknown>) };
    const existing = Array.isArray(payload["productSkus"])
      ? (payload["productSkus"] as unknown[]).map(String).filter(Boolean)
      : [];
    if (existing.length) continue;
    payload["productSkus"] = [...upgrade.skus];
    if (upgrade.featuredSku) payload["featuredSku"] = upgrade.featuredSku;
    doc.payload = payload;
    doc.markModified("payload");
    await doc.save();
    logger.info("content bootstrap: filled empty shelf SKUs", {
      sectionKey: upgrade.sectionKey,
      skus: upgrade.skus.length,
    });
  }
}

function boxCentimetres(box: string) {
  const match = box.match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/i);
  if (!match) return {};
  return {
    packLengthCm: Number(match[1]),
    packWidthCm: Number(match[2]),
    packHeightCm: Number(match[3]),
  };
}

/** Fill CRM fields the marketing seed does not spell out, without touching stock. */
function crmCatalogFields(product: (typeof LANDING_STOREFRONT_PRODUCTS)[number], categoryId?: string) {
  const gstPercent = 3;
  const metal = "metal" in product ? product.metal : undefined;
  const weight = "metalWeightG" in product ? product.metalWeightG : undefined;
  const live =
    product.priceType === "Live-rate" &&
    (metal === "Gold" || metal === "Silver") &&
    typeof weight === "number" &&
    weight > 0 &&
    product.price > 0;
  const metalRatePerGram = live
    ? Math.round((product.price / (weight * (1 + gstPercent / 100))) * 100) / 100
    : undefined;
  return {
    ...product,
    categoryId,
    gstPercent,
    wizardStep: 4,
    visibleInSearch: true,
    inStock: true,
    showCertificateOnPage: true,
    lowStockAt: 5,
    insuranceCoveredByBilva: true,
    shortDescription: "shortDescription" in product && product.shortDescription
      ? product.shortDescription
      : product.detailLine,
    ...boxCentimetres(product.box),
    ...(metalRatePerGram != null ? { metalRatePerGram } : {}),
    documents: [
      {
        name: metal ? "Purity certificate" : "Product certificate",
        status: "Ready" as const,
      },
    ],
  };
}

/** Upsert marketing products so home shelves resolve from /catalog/products. */
export async function ensureLandingStorefrontProducts() {
  let created = 0;
  const ids = new Map<string, string>();
  for (const name of new Set(LANDING_STOREFRONT_PRODUCTS.map((p) => p.category))) {
    const slug = name.toLowerCase();
    const category = await BilvaCategoryModel.findOneAndUpdate(
      { $or: [{ name }, { slug }] },
      { $setOnInsert: { name, slug, sortOrder: ids.size + 1 } },
      { upsert: true, new: true, timestamps: false },
    );
    // Older demo databases predate category visibility and stable product references.
    await BilvaCategoryModel.updateOne(
      { pub_id: category.pub_id, enabled: { $exists: false } },
      { $set: { enabled: true } },
    );
    await BilvaProductModel.updateMany(
      { category: category.name, categoryId: null },
      { $set: { categoryId: category.pub_id } },
    );
    ids.set(name, category.pub_id);
  }
  for (const product of LANDING_STOREFRONT_PRODUCTS) {
    const { stock, ...fields } = crmCatalogFields(product, ids.get(product.category));
    const result = await BilvaProductModel.updateOne(
      { sku: product.sku },
      { $setOnInsert: { stock }, $set: fields },
      { upsert: true },
    );
    created += result.upsertedCount;
  }
  await fillEmptyHomeShelfSkus();
  if (created) {
    logger.info("content bootstrap: storefront products inserted", { created });
  }
}

const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

function toPublicImagePath(value: string): string | null {
  if (value.startsWith("/images/")) return value;
  // Absolute URLs that still point at the Next public folder shape.
  try {
    if (value.startsWith("http://") || value.startsWith("https://")) {
      const pathname = new URL(value).pathname;
      if (pathname.startsWith("/images/")) return pathname;
    }
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Copy landing-page images referenced by CMS payloads + product photos (`/images/...`)
 * into object storage and rewrite those URLs. Needs LANDING_ASSETS_DIR.
 */
export async function importLandingMedia() {
  const root = env.LANDING_ASSETS_DIR ? path.resolve(env.LANDING_ASSETS_DIR) : null;
  if (!root) {
    logger.warn("landing media import skipped: LANDING_ASSETS_DIR not set");
    return { sections: 0, products: 0, images: 0 };
  }

  const urlFor = new Map<string, string>();

  const upload = async (sourcePath: string): Promise<string | null> => {
    const cached = urlFor.get(sourcePath);
    if (cached) return cached;
    const existing = await FileModel.findOne({ sourcePath, library: true, deletedAt: null }).lean();
    if (existing) {
      const url = buildPublicUrl(existing.key);
      urlFor.set(sourcePath, url);
      return url;
    }
    const file = path.resolve(root, `.${sourcePath}`);
    if (!file.startsWith(root + path.sep) && file !== root) return null;
    const mimeType = IMAGE_TYPES[path.extname(file).toLowerCase()];
    if (!mimeType) return null;
    let body: Buffer;
    try {
      body = await fs.readFile(file);
    } catch {
      logger.warn("landing media import: file missing", { sourcePath });
      return null;
    }
    const key = `media/landing${sourcePath.replace(/^\/images/, "")}`;
    await putObject(key, body, mimeType);
    await FileModel.create({
      key,
      url: buildPublicUrl(key),
      name: path.basename(file),
      mimeType,
      size: body.length,
      status: "uploaded",
      library: true,
      folder: "landing",
      sourcePath,
    });
    const url = buildPublicUrl(key);
    urlFor.set(sourcePath, url);
    return url;
  };

  let images = 0;
  const rewrite = async (value: unknown): Promise<{ next: unknown; changed: boolean }> => {
    if (typeof value === "string") {
      if (value.includes("/media/landing/")) return { next: value, changed: false };
      const sourcePath = toPublicImagePath(value);
      if (!sourcePath) return { next: value, changed: false };
      const url = await upload(sourcePath);
      if (url && url !== value) {
        images += 1;
        return { next: url, changed: true };
      }
      return { next: value, changed: false };
    }
    if (Array.isArray(value)) {
      let changed = false;
      const next = [];
      for (const item of value) {
        const result = await rewrite(item);
        changed = changed || result.changed;
        next.push(result.next);
      }
      return { next, changed };
    }
    if (value && typeof value === "object") {
      let changed = false;
      const next: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        const result = await rewrite(v);
        changed = changed || result.changed;
        next[k] = result.next;
      }
      return { next, changed };
    }
    return { next: value, changed: false };
  };

  let sections = 0;
  const docs = await BilvaLandingSectionModel.find({});
  for (const doc of docs) {
    const result = await rewrite(doc.payload ?? {});
    if (!result.changed) continue;
    doc.payload = result.next as Record<string, unknown>;
    doc.markModified("payload");
    await doc.save();
    sections += 1;
  }

  let products = 0;
  const productDocs = await BilvaProductModel.find({ "photos.0": { $exists: true } });
  for (const product of productDocs) {
    const result = await rewrite(product.photos ?? []);
    if (!result.changed) continue;
    product.photos = result.next as typeof product.photos;
    product.markModified("photos");
    await product.save();
    products += 1;
  }

  if (sections || products || images) {
    logger.info("landing media import: assets moved to object storage", {
      sections,
      products,
      images,
    });
  }

  await syncPublicMediaUrls();
  return { sections, products, images };
}

/**
 * Replace stored localhost MinIO URLs with the current S3_PUBLIC_URL so browsers on the
 * public site do not request images from the visitor's own machine.
 */
export async function syncPublicMediaUrls() {
  const publicBase = (env.S3_PUBLIC_URL || "").replace(/\/$/, "");
  if (!publicBase || /localhost|127\.0\.0\.1/i.test(publicBase)) {
    logger.warn(
      "S3_PUBLIC_URL is missing or still points at localhost; landing images may break on the public site",
    );
    return;
  }

  const oldBases = Array.from(
    new Set(
      [
        `http://localhost:8900/${env.S3_BUCKET}`,
        `http://127.0.0.1:8900/${env.S3_BUCKET}`,
        `http://localhost:${process.env["MINIO_PORT"] || "8900"}/${env.S3_BUCKET}`,
        `http://127.0.0.1:${process.env["MINIO_PORT"] || "8900"}/${env.S3_BUCKET}`,
      ]
        .map((b) => b.replace(/\/$/, ""))
        .filter((b) => b !== publicBase),
    ),
  );

  const rewriteString = (value: string): string => {
    for (const old of oldBases) {
      if (value === old || value.startsWith(`${old}/`)) {
        return `${publicBase}${value.slice(old.length)}`;
      }
    }
    return value;
  };

  const rewriteValue = (value: unknown): { next: unknown; changed: boolean } => {
    if (typeof value === "string") {
      const next = rewriteString(value);
      return { next, changed: next !== value };
    }
    if (Array.isArray(value)) {
      let changed = false;
      const next = value.map((item) => {
        const result = rewriteValue(item);
        changed = changed || result.changed;
        return result.next;
      });
      return { next, changed };
    }
    if (value && typeof value === "object") {
      let changed = false;
      const next: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        const result = rewriteValue(item);
        changed = changed || result.changed;
        next[key] = result.next;
      }
      return { next, changed };
    }
    return { next: value, changed: false };
  };

  let sections = 0;
  const docs = await BilvaLandingSectionModel.find({});
  for (const doc of docs) {
    const result = rewriteValue(doc.payload ?? {});
    if (!result.changed) continue;
    doc.payload = result.next as Record<string, unknown>;
    doc.markModified("payload");
    await doc.save();
    sections += 1;
  }

  let products = 0;
  const productDocs = await BilvaProductModel.find({ "photos.0": { $exists: true } });
  for (const product of productDocs) {
    const result = rewriteValue(product.photos ?? []);
    if (!result.changed) continue;
    product.photos = result.next as typeof product.photos;
    product.markModified("photos");
    await product.save();
    products += 1;
  }

  let files = 0;
  const media = await FileModel.find({ key: { $exists: true, $ne: "" }, deletedAt: null }).select(
    "_id key url",
  );
  for (const file of media) {
    if (!file.key) continue;
    const url = buildPublicUrl(file.key);
    if (file.url === url) continue;
    file.url = url;
    await file.save();
    files += 1;
  }

  if (sections || products || files) {
    logger.info("landing media public URLs synced", { sections, products, files, publicBase });
  }
}
