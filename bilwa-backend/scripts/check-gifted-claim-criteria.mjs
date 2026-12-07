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

const userPubId = "usr_yrkddBbFgimFXmu6";
const listingPubId = "gft_iLFvbNn7J5NMF9Rt";

await mongoose.connect(env.MONGO_URI, {
  dbName: env.MONGO_DB || "inflio",
  serverSelectionTimeoutMS: 25000,
});
const db = mongoose.connection.db;

const user = await db.collection("users").findOne({ pub_id: userPubId });
console.log("user", user ? { _id: user._id, pub_id: user.pub_id, role: user.role, name: user.name } : null);

const creator = await db.collection("creators").findOne({ userId: user?._id });
if (!creator) {
  console.log("NO CREATOR PROFILE");
  await mongoose.disconnect();
  process.exit(0);
}

const ig = (creator.accounts || []).find((a) => a.platform === "instagram");
const tt = (creator.accounts || []).find((a) => a.platform === "tiktok");
const yt = (creator.accounts || []).find((a) => a.platform === "youtube");

console.log(
  JSON.stringify(
    {
      verified: creator.verified,
      country: creator.country,
      city: creator.city,
      category: creator.category,
      tags: creator.tags,
      engagement: creator.engagement,
      igFollowers: ig?.followers ?? 0,
      ttFollowers: tt?.followers ?? 0,
      ytFollowers: yt?.followers ?? 0,
      accounts: (creator.accounts || []).map((a) => ({
        platform: a.platform,
        followers: a.followers,
        handle: a.handle,
      })),
    },
    null,
    2,
  ),
);

const listing = await db.collection("giftedlistings").findOne({ pub_id: listingPubId });
const c = listing?.criteria || {};
const fails = [];

if ((listing.verifiedOnly || c.verifiedOnly) && !creator.verified) {
  fails.push("verifiedOnly — listing requires a verified creator, but creator.verified=false");
}
if ((c.minFollowersIG ?? 0) > (ig?.followers ?? 0)) {
  fails.push(
    `minFollowersIG — need >= ${c.minFollowersIG}, have ${ig?.followers ?? 0} (IG connected: ${!!ig})`,
  );
}
if ((c.minFollowersTT ?? 0) > (tt?.followers ?? 0)) {
  fails.push(`minFollowersTT — need >= ${c.minFollowersTT}, have ${tt?.followers ?? 0}`);
}
if ((c.minFollowersYT ?? 0) > (yt?.followers ?? 0)) {
  fails.push(`minFollowersYT — need >= ${c.minFollowersYT}, have ${yt?.followers ?? 0}`);
}
if (c.niches?.length) {
  const tags = new Set([
    ...(creator.tags || []).map((t) => String(t).toLowerCase()),
    String(creator.category || "").toLowerCase(),
  ]);
  if (!c.niches.some((n) => tags.has(String(n).toLowerCase()))) {
    fails.push(
      `niches — listing wants [${c.niches.join(", ")}], creator has category="${creator.category || ""}" tags=[${(creator.tags || []).join(", ")}]`,
    );
  }
}

console.log("\nFAILING CHECKS:");
if (!fails.length) console.log("(none — should pass?)");
else fails.forEach((f) => console.log("-", f));

await mongoose.disconnect();
