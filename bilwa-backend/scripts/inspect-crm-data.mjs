import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../.env");

function loadEnv(filePath) {
  const active = {};
  for (const raw of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    active[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return active;
}

const env = loadEnv(envPath);
const uri = env.MONGO_URI;
const dbName = env.MONGO_DB || "inflio";

await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 25000 });
const db = mongoose.connection.db;

const crmCols = [
  "crmbrands",
  "crmcontacts",
  "crmdeals",
  "crminvoices",
  "crmcontracts",
  "crmreminders",
];

for (const name of crmCols) {
  const count = await db.collection(name).countDocuments().catch(() => -1);
  console.log(`\n=== ${name}: ${count} ===`);
  if (count > 0 && count <= 100) {
    const docs = await db
      .collection(name)
      .find({})
      .project({
        companyName: 1,
        name: 1,
        title: 1,
        email: 1,
        invoiceNumber: 1,
        stage: 1,
        notes: 1,
        source: 1,
        partnerType: 1,
        handle: 1,
        creatorId: 1,
        createdAt: 1,
      })
      .limit(50)
      .toArray();
    for (const d of docs) {
      console.log(JSON.stringify(d));
    }
  } else if (count > 100) {
    const sample = await db.collection(name).find({}).limit(10).toArray();
    console.log("sample:", JSON.stringify(sample.map((d) => ({
      companyName: d.companyName,
      name: d.name,
      title: d.title,
      email: d.email,
    }))));
  }
}

// Also check content gaps / comments / collab that CRM UI shows
for (const name of ["contentgaps", "contentcomments", "collaborationcandidates", "commentclusters", "audienceintents"]) {
  const count = await db.collection(name).countDocuments().catch(() => -1);
  console.log(`\n=== ${name}: ${count} ===`);
  if (count > 0 && count <= 30) {
    const docs = await db.collection(name).find({}).limit(20).toArray();
    console.log(JSON.stringify(docs.map((d) => ({
      topic: d.topic,
      companyName: d.companyName,
      displayName: d.displayName,
      handle: d.handle,
      name: d.name,
      platformCommentId: d.platformCommentId,
      text: d.text?.slice?.(0, 80),
      creatorId: d.creatorId,
    })), null, 0));
  }
}

await mongoose.disconnect();
