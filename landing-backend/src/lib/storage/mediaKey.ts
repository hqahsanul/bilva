import type { Schema } from "mongoose";
import { buildPublicUrl, extractObjectKey } from "./s3.js";

/** Object keys created by uploads: `usr_…/fil_…/filename.ext` */
const STORAGE_KEY_RE = /^usr_[A-Za-z0-9]+\/fil_[A-Za-z0-9]+\//;

export const isStorageObjectKey = (value: string): boolean => STORAGE_KEY_RE.test(value);

export const coerceMediaKey = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) {
    return extractObjectKey(trimmed) ?? trimmed;
  }
  return trimmed.replace(/^\/+/, "");
};

/** Persist only the S3 object key (legacy full URLs are coerced on write). */
export const normalizeMediaForStorage = (value: string | null | undefined): string | undefined => {
  if (value == null) return undefined;
  if (value === "") return "";
  const key = coerceMediaKey(value);
  if (isStorageObjectKey(key)) return key;
  if (/^https?:\/\//i.test(value)) {
    const extracted = extractObjectKey(value);
    if (extracted && isStorageObjectKey(extracted)) return extracted;
  }
  return key;
};

/** Build a public CDN/bucket URL for API responses. */
export const serializeMediaValue = (value: string | null | undefined): string | null | undefined => {
  if (value == null || value === "") return value;
  const key = coerceMediaKey(value);
  if (isStorageObjectKey(key)) return buildPublicUrl(key);
  if (/^https?:\/\//i.test(value)) {
    const extracted = extractObjectKey(value);
    if (extracted && isStorageObjectKey(extracted)) return buildPublicUrl(extracted);
  }
  return value;
};

const STORED_MEDIA_FIELDS = ["img", "logoUrl", "avatarUrl", "bannerUrl", "coverImageUrl", "fileUrl"] as const;

export const serializeMediaFields = <T extends Record<string, unknown>>(doc: T): T => {
  const out = { ...doc };
  for (const field of STORED_MEDIA_FIELDS) {
    const val = out[field];
    if (typeof val === "string") {
      (out as Record<string, unknown>)[field] = serializeMediaValue(val);
    }
  }
  return out;
};

export const serializeMediaFieldsList = <T extends Record<string, unknown>>(docs: T[]): T[] =>
  docs.map(serializeMediaFields);

export const attachMediaKeyPreSave = (schema: Schema, fields: readonly string[]) => {
  schema.pre("save", function normalizeMediaKeys() {
    for (const field of fields) {
      const val = this.get(field);
      if (typeof val === "string" && val) {
        this.set(field, normalizeMediaForStorage(val));
      }
    }
  });
};
