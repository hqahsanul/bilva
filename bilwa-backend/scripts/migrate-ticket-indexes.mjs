import mongoose from "mongoose";

const uri = process.env.MONGO_URI ?? "mongodb://localhost:27019/inflio";
const dbName = process.env.MONGO_DB ?? "inflio";

await mongoose.connect(uri, { dbName });
const coll = mongoose.connection.db.collection("tickets");
const indexes = await coll.indexes();

for (const idx of indexes) {
  if (idx.key?.tierId === 1 && idx.key?.userId === 1 && idx.unique) {
    const name = idx.name ?? "tierId_1_userId_1";
    await coll.dropIndex(name);
    console.log("Dropped", name);
  }
}

const after = await coll.indexes();
const tierUser = after.find((i) => i.key?.tierId === 1 && i.key?.userId === 1);
console.log("tierId+userId index:", tierUser ? (tierUser.unique ? "STILL UNIQUE" : "non-unique OK") : "missing");
await mongoose.disconnect();
