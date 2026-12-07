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

const user = await db.collection("users").findOne({ pub_id: "usr_yrkddBbFgimFXmu6" });
if (!user) {
  console.error("user not found");
  process.exit(1);
}

const r = await db.collection("creators").updateOne(
  { userId: user._id },
  {
    $set: {
      verified: true,
      category: "Lifestyle",
      tags: ["Lifestyle"],
      updatedAt: new Date(),
    },
  },
);

console.log("matched", r.matchedCount, "modified", r.modifiedCount);

const c = await db.collection("creators").findOne(
  { userId: user._id },
  { projection: { verified: 1, category: 1, tags: 1, accounts: 1 } },
);
const ig = (c.accounts || []).find((a) => a.platform === "instagram");
console.log(
  JSON.stringify(
    {
      verified: c.verified,
      category: c.category,
      tags: c.tags,
      igFollowers: ig?.followers ?? 0,
    },
    null,
    2,
  ),
);

await mongoose.disconnect();
