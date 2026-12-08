#!/usr/bin/env node
/**
 * Rewrite stored localhost MinIO URLs to the public host.
 * Usage on the server (API container running):
 *   bilwa start backend   # after S3_PUBLIC_URL is set
 * or one-shot:
 *   docker exec -e S3_PUBLIC_URL=http://37.27.0.200:8900/bilwa bilwa-backend \
 *     node -e "..."  (prefer: copy this script)
 *
 * From repo root with Node + MONGO_URI:
 *   node scripts/fix-media-public-urls.mjs
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicBase = (process.env.S3_PUBLIC_URL || "http://37.27.0.200:8900/bilwa").replace(/\/$/, "");
const bucket = process.env.S3_BUCKET || "bilwa";

function readEnv(key) {
  try {
    const text = readFileSync(resolve(root, ".env"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trim = line.trim();
      if (!trim || trim.startsWith("#") || !trim.startsWith(`${key}=`)) continue;
      let val = trim.slice(key.length + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      return val;
    }
  } catch {
    /* ignore */
  }
  return "";
}

const mongoUri =
  process.env.MONGO_URI ||
  (process.env.SEED_IN_CONTAINER === "1"
    ? `mongodb://${process.env.MONGO_ROOT_USER || "bilwa"}:${process.env.MONGO_ROOT_PASSWORD || "bilwa_mongo_change_me"}@mongo:27017/${process.env.MONGO_DB || "bilwa_crm"}?authSource=admin`
    : "") ||
  (() => {
    const user = readEnv("MONGO_ROOT_USER") || "bilwa";
    const pass = readEnv("MONGO_ROOT_PASSWORD") || "bilwa_mongo_change_me";
    const db = readEnv("MONGO_DB") || "bilwa_crm";
    const port = readEnv("MONGO_PORT") || "8270";
    return `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@127.0.0.1:${port}/${db}?authSource=admin`;
  })();

const oldBases = [
  `http://localhost:8900/${bucket}`,
  `http://127.0.0.1:8900/${bucket}`,
].filter((b) => b !== publicBase);

function rewriteString(value) {
  for (const old of oldBases) {
    if (value === old || value.startsWith(`${old}/`)) {
      return `${publicBase}${value.slice(old.length)}`;
    }
  }
  return value;
}

function rewriteValue(value) {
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
    const next = {};
    for (const [key, item] of Object.entries(value)) {
      const result = rewriteValue(item);
      changed = changed || result.changed;
      next[key] = result.next;
    }
    return { next, changed };
  }
  return { next: value, changed: false };
}

await mongoose.connect(mongoUri);
const sections = mongoose.connection.collection("bilwa_landing_sections");
const files = mongoose.connection.collection("files");

let sectionCount = 0;
for await (const doc of sections.find({})) {
  const result = rewriteValue(doc.payload ?? {});
  if (!result.changed) continue;
  await sections.updateOne({ _id: doc._id }, { $set: { payload: result.next } });
  sectionCount += 1;
}

let fileCount = 0;
for await (const doc of files.find({ key: { $type: "string" }, deletedAt: null })) {
  const url = `${publicBase}/${String(doc.key).replace(/^\/+/, "")}`;
  if (doc.url === url) continue;
  await files.updateOne({ _id: doc._id }, { $set: { url } });
  fileCount += 1;
}

console.log(`Updated ${sectionCount} landing section(s) and ${fileCount} file record(s) → ${publicBase}`);
await mongoose.disconnect();
