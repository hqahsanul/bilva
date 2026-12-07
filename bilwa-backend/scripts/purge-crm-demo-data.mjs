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

const SAMPLE_COMMENT_SNIPPETS = [
  "Can you please make a beginner Docker tutorial?",
  "How do you setup Docker for Python and Node.js",
  "Need a complete Docker for beginners video",
  "Please explain Docker vs Virtual Machines",
  "Docker guide when??",
  "What camera lens did you use for the cinematic",
  "Can you show how to edit speed ramps",
  "How do you price your brand deals",
  "What AI prompt techniques do you use",
  "Which microphone do you use?",
  "The audio in this video is really bad",
  "Where can I buy the desk lamp",
  "Do you have an affiliate link for the Sony",
  "Would love to collaborate on a tech review",
  "Check out my channel for free followers",
];

await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 25000 });
const db = mongoose.connection.db;
const cols = (await db.listCollections().toArray()).map((c) => c.name);

const del = async (name, filter = {}) => {
  if (!cols.includes(name)) {
    console.log("skip", name);
    return 0;
  }
  const r = await db.collection(name).deleteMany(filter);
  console.log(`deleted ${name}${Object.keys(filter).length ? " (filtered)" : " (ALL)"}: ${r.deletedCount}`);
  return r.deletedCount;
};

// Nuclear wipe of CRM entities that are leftover seed / orphaned demo
await del("crminvoices");
await del("crmcontracts");
await del("crmreminders");
await del("crmdeals");
await del("crmcontacts");
await del("crmbrands");

// Collab finder static pool results + analyses
await del("collaborationcandidates");
await del("collaborationanalyses");

// Remaining sample comments (no ci_sample_ id) by text fingerprint
if (cols.includes("contentcomments")) {
  const or = SAMPLE_COMMENT_SNIPPETS.map((s) => ({
    text: { $regex: s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
  }));
  or.push({ platformCommentId: /^ci_sample_/ });
  await del("contentcomments", { $or: or });
}

// Sample / leftover gaps
await del("contentgaps");
await del("contentplans");

// Derived intel that may still exist for other creators
await del("commentclusters");
await del("commentinsights");
await del("commentalerts");
await del("audienceintents");
await del("audienceintentmetrics");
await del("audienceintentevidences");
await del("audienceintentactions");
await del("audienceintentideas");

// Sample content items
await del("contentitems", {
  $or: [
    { platformContentId: { $in: ["yt_001", "yt_002", "yt_003"] } },
    { platformContentId: /^cf_sample_/ },
    { platformContentId: /^ci_sample_/ },
  ],
});

console.log("\n--- remaining counts ---");
for (const name of [
  "crmbrands",
  "crmcontacts",
  "crmdeals",
  "crminvoices",
  "crmcontracts",
  "crmreminders",
  "collaborationcandidates",
  "collaborationanalyses",
  "contentcomments",
  "contentgaps",
  "contentitems",
  "audienceintents",
]) {
  if (!cols.includes(name)) continue;
  console.log(name, await db.collection(name).countDocuments());
}

await mongoose.disconnect();
console.log("done");
