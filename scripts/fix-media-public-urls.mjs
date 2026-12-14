#!/usr/bin/env node
/**
 * Rewrite stored localhost MinIO URLs to the public host.
 *
 * On the server (API container running):
 *   docker cp scripts/fix-media-public-urls.mjs bilva-backend:/tmp/fix-media-public-urls.mjs
 *   docker exec -e SEED_IN_CONTAINER=1 -e S3_PUBLIC_URL=http://72.60.200.42:8900/bilva \
 *     bilva-backend node /tmp/fix-media-public-urls.mjs
 *
 * From repo root with Node:
 *   node scripts/fix-media-public-urls.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const inContainer = process.env.SEED_IN_CONTAINER === "1";
const requireFromBackend = inContainer
  ? createRequire("/app/package.json")
  : createRequire(
      path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "bilva-backend", "package.json"),
    );
const mongoose = requireFromBackend("mongoose");

const ROOT = inContainer ? "" : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const raw of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    let val = line.slice(i + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[line.slice(0, i).trim()] = val;
  }
  return out;
}

function buildMongoUri(env) {
  if (env.MONGO_URI && String(env.MONGO_URI).trim()) return String(env.MONGO_URI).trim();
  const user = env.MONGO_ROOT_USER || "bilva";
  const pass = env.MONGO_ROOT_PASSWORD || "bilwa_mongo_change_me";
  const db = env.MONGO_DB || "bilwa_crm";
  const host = inContainer ? "mongo" : env.MONGO_HOST || "127.0.0.1";
  const port = inContainer ? "27017" : env.MONGO_PORT || "8270";
  return `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}/${db}?authSource=admin`;
}

const env = inContainer
  ? process.env
  : {
      ...loadEnvFile(path.join(ROOT, ".env.example")),
      ...loadEnvFile(path.join(ROOT, ".env")),
      ...process.env,
    };

const publicBase = String(env.S3_PUBLIC_URL || "http://72.60.200.42:8900/bilva").replace(/\/$/, "");
const bucket = env.S3_BUCKET || "bilva";
const mongoUri = buildMongoUri(env);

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
