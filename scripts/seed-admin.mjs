#!/usr/bin/env node
/**
 * Seed / upsert the CRM admin from the repo-root .env
 *
 * Required in repo-root .env:
 *   ADMIN_EMAIL=
 * Optional:
 *   ADMIN_NAME=Bilva Admin
 *
 * Admins sign in with an email code and an authenticator app (set up on first login),
 * so no password is stored.
 *
 * Usage:
 *   node scripts/seed-admin.mjs
 *   bilwa seed admin
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const inContainer = process.env.SEED_IN_CONTAINER === "1";
const requireFromBackend = inContainer
  ? createRequire("/app/package.json")
  : createRequire(
      path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "bilwa-backend", "package.json"),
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

function newPubId(prefix = "usr") {
  const alphabet = "23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  let id = "";
  const bytes = crypto.randomBytes(16);
  for (let i = 0; i < 16; i++) id += alphabet[bytes[i] % alphabet.length];
  return `${prefix}_${id}`;
}

function buildMongoUri(env) {
  if (env.MONGO_URI && env.MONGO_URI.trim()) return env.MONGO_URI.trim();

  const user = env.MONGO_ROOT_USER || "bilwa";
  const pass = env.MONGO_ROOT_PASSWORD || "bilwa_mongo_change_me";
  const db = env.MONGO_DB || "bilwa_crm";
  const host = env.MONGO_HOST || "127.0.0.1";
  const port = env.MONGO_PORT || "8270";
  return `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}/${db}?authSource=admin`;
}

const env = inContainer
  ? process.env
  : {
      ...loadEnvFile(path.join(ROOT, ".env.example")),
      ...loadEnvFile(path.join(ROOT, ".env")),
      SEED_MODE: process.env.SEED_MODE,
    };

const email = (env.ADMIN_EMAIL || "").trim().toLowerCase();
const name = (env.ADMIN_NAME || "Bilva Admin").trim() || "Bilva Admin";

if (!email || !email.includes("@")) {
  console.error("Set ADMIN_EMAIL in the repo-root .env (e.g. admin@bilwa.com)");
  process.exit(1);
}

const uri = buildMongoUri(env);
const dbName = env.MONGO_DB || "bilwa_crm";

console.log(`Connecting to MongoDB (${dbName})…`);
await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 20000 });

const users = mongoose.connection.db.collection("users");
const now = new Date();
const mode = String(env.SEED_MODE || "seed").trim().toLowerCase();

if (mode === "remove" || mode === "unseed") {
  const result = await users.deleteOne({ email, role: "admin" });
  await mongoose.connection.db.collection("emailverifications").deleteMany({ email });
  await mongoose.disconnect();
  if (result.deletedCount) console.log(`Removed admin: ${email}`);
  else console.log(`No admin found for ${email}`);
  process.exit(0);
}

const existing = await users.findOne({ email });
if (existing) {
  await users.updateOne(
    { _id: existing._id },
    {
      $set: {
        name,
        role: "admin",
        emailVerifiedAt: existing.emailVerifiedAt || now,
        authProvider: "email",
        origin: "platform",
        updatedAt: now,
      },
    },
  );
  console.log(`Updated admin: ${email} (${existing.pub_id || existing._id})`);
} else {
  const pub_id = newPubId("usr");
  await users.insertOne({
    pub_id,
    email,
    name,
    role: "admin",
    emailVerifiedAt: now,
    authProvider: "email",
    origin: "platform",
    refreshTokenIds: [],
    createdAt: now,
    updatedAt: now,
  });
  console.log(`Created admin: ${email} (${pub_id})`);
}

await mongoose.disconnect();
console.log(
  `Done. Sign in at http://localhost:8001 with ${email}: enter the emailed code, then set up an authenticator app on first login.`,
);
