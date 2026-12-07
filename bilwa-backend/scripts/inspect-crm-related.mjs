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

await mongoose.connect(env.MONGO_URI, { dbName: env.MONGO_DB || "inflio", serverSelectionTimeoutMS: 25000 });
const db = mongoose.connection.db;

const names = (await db.listCollections().toArray()).map((c) => c.name).sort();
const interesting = names.filter((n) =>
  /crm|reputation|campaign|comment|content|collab|audience|intent/i.test(n),
);
for (const n of interesting) {
  const count = await db.collection(n).countDocuments();
  if (count === 0) continue;
  console.log(`\n${n}: ${count}`);
  const docs = await db.collection(n).find({}).limit(5).toArray();
  for (const d of docs) {
    const slim = {
      _id: d._id,
      creatorId: d.creatorId,
      label: d.label,
      keyword: d.keyword,
      title: d.title,
      name: d.name,
      companyName: d.companyName,
      displayName: d.displayName,
      topic: d.topic,
      text: typeof d.text === "string" ? d.text.slice(0, 60) : undefined,
      caption: typeof d.caption === "string" ? d.caption.slice(0, 60) : undefined,
      platformContentId: d.platformContentId,
    };
    console.log(JSON.stringify(slim));
  }
}

await mongoose.disconnect();
