import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(__dirname, "../.env"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.trim().startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

await mongoose.connect(env.MONGO_URI, {
  dbName: env.MONGO_DB || "inflio",
  serverSelectionTimeoutMS: 25000,
});
const db = mongoose.connection.db;

const r1 = await db.collection("contentitems").deleteMany({
  platformContentId: {
    $in: [
      "ig_001",
      "ig_002",
      "ig_003",
      "yt_001",
      "yt_002",
      "yt_003",
      "ci_yt_001",
      "ci_yt_002",
      "ci_yt_003",
    ],
  },
});
const r2 = await db.collection("contentitems").deleteMany({
  platformContentId: /^(ci_|cf_|yt_|ig_)/,
});

console.log("deleted contentitems", r1.deletedCount + r2.deletedCount);
console.log("left contentitems", await db.collection("contentitems").countDocuments());
console.log({
  crmbrands: await db.collection("crmbrands").countDocuments(),
  crmdeals: await db.collection("crmdeals").countDocuments(),
  crmreminders: await db.collection("crmreminders").countDocuments(),
  crminvoices: await db.collection("crminvoices").countDocuments(),
  crmcontracts: await db.collection("crmcontracts").countDocuments(),
  crmcontacts: await db.collection("crmcontacts").countDocuments(),
  collaborationcandidates: await db.collection("collaborationcandidates").countDocuments(),
  contentgaps: await db.collection("contentgaps").countDocuments(),
  contentcomments: await db.collection("contentcomments").countDocuments(),
});

await mongoose.disconnect();
