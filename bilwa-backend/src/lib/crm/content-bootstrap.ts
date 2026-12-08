import { promises as fs } from "node:fs";
import path from "node:path";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";
import { BilwaCatalogFilterModel } from "../models/bilwa-catalog-filter.model.js";
import { BilwaLandingSectionModel } from "../models/bilwa-landing-section.model.js";
import { FileModel } from "../models/file.model.js";
import { buildPublicUrl, putObject } from "../storage/s3.js";
import { CATALOG_FILTER_DEFAULTS } from "./catalog-filter-defaults.js";
import { LANDING_CONTENT_DEFAULTS } from "./landing-content-defaults.js";
import { NAV_ANNOUNCEMENT_DEFAULT, NAV_MENU_DEFAULT } from "./nav-menu-default.js";

/** Insert any missing landing sections and filter groups. Existing CRM edits are never overwritten. */
export async function ensureContentDefaults() {
  let sections = 0;
  for (const def of LANDING_CONTENT_DEFAULTS) {
    const result = await BilwaLandingSectionModel.updateOne(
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
  const nav = await BilwaLandingSectionModel.findOne({ pageKey: "global", sectionKey: "nav" });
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
      // Weight chips: show at most 4 for Silver so the menu does not need Show all.
      if (item && typeof item === "object" && Array.isArray((item as { columns?: unknown[] }).columns)) {
        for (const col of (item as { columns: unknown[] }).columns) {
          if (!col || typeof col !== "object") continue;
          const groups = (col as { chipGroups?: unknown[] }).chipGroups;
          if (!Array.isArray(groups)) continue;
          for (const group of groups) {
            if (!group || typeof group !== "object") continue;
            const label = typeof (group as { label?: unknown }).label === "string"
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
    filters += result.upsertedCount;
  }

  if (sections || filters) logger.info("content bootstrap: defaults inserted", { sections, filters });
}

const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

/**
 * Copy landing-page images referenced by the menu (`/images/...`) into object storage and point the
 * menu at the stored copies. Needs LANDING_ASSETS_DIR (the landing `public` folder, mounted read-only).
 */
export async function importLandingMedia() {
  const root = env.LANDING_ASSETS_DIR ? path.resolve(env.LANDING_ASSETS_DIR) : null;
  if (!root) return;

  const nav = await BilwaLandingSectionModel.findOne({ pageKey: "global", sectionKey: "nav" });
  if (!nav) return;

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
    if (!file.startsWith(root + path.sep)) return null;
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
      folder: "menu",
      sourcePath,
    });
    const url = buildPublicUrl(key);
    urlFor.set(sourcePath, url);
    return url;
  };

  let changed = 0;
  const rewrite = async (value: unknown): Promise<unknown> => {
    if (typeof value === "string" && value.startsWith("/images/")) {
      const url = await upload(value);
      if (url) {
        changed += 1;
        return url;
      }
      return value;
    }
    if (Array.isArray(value)) return Promise.all(value.map(rewrite));
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) out[k] = await rewrite(v);
      return out;
    }
    return value;
  };

  const payload = await rewrite(nav.payload ?? {});
  if (changed) {
    nav.payload = payload as Record<string, unknown>;
    nav.markModified("payload");
    await nav.save();
    logger.info("landing media import: menu images moved to object storage", { images: changed });
  }

  await syncPublicMediaUrls();
}

/**
 * Replace stored localhost MinIO URLs with the current S3_PUBLIC_URL so browsers on the
 * public site do not request images from the visitor's own machine.
 */
export async function syncPublicMediaUrls() {
  const publicBase = (env.S3_PUBLIC_URL || "").replace(/\/$/, "");
  if (!publicBase || /localhost|127\.0\.0\.1/i.test(publicBase)) {
    logger.warn("S3_PUBLIC_URL is missing or still points at localhost; menu images will break on the public site");
    return;
  }

  const oldBases = Array.from(
    new Set([
      `http://localhost:8900/${env.S3_BUCKET}`,
      `http://127.0.0.1:8900/${env.S3_BUCKET}`,
      `http://localhost:${process.env["MINIO_PORT"] || "8900"}/${env.S3_BUCKET}`,
      `http://127.0.0.1:${process.env["MINIO_PORT"] || "8900"}/${env.S3_BUCKET}`,
    ].map((b) => b.replace(/\/$/, "")).filter((b) => b !== publicBase)),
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
  const docs = await BilwaLandingSectionModel.find({});
  for (const doc of docs) {
    const result = rewriteValue(doc.payload ?? {});
    if (!result.changed) continue;
    doc.payload = result.next as Record<string, unknown>;
    doc.markModified("payload");
    await doc.save();
    sections += 1;
  }

  let files = 0;
  const media = await FileModel.find({ key: { $exists: true, $ne: "" }, deletedAt: null }).select("_id key url");
  for (const file of media) {
    if (!file.key) continue;
    const url = buildPublicUrl(file.key);
    if (file.url === url) continue;
    file.url = url;
    await file.save();
    files += 1;
  }

  if (sections || files) {
    logger.info("landing media public URLs synced", { sections, files, publicBase });
  }
}
