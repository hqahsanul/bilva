import { env } from "../src/lib/config/env.js";
import { connectMongo, disconnectMongo } from "../src/lib/db/mongo.js";
import { ensureLandingStorefrontProducts } from "../src/lib/crm/content-bootstrap.js";

if (env.NODE_ENV !== "development" || !/^mongodb:\/\/(?:[^@/]+@)?(?:localhost|127\.0\.0\.1)(?::\d+)?\//.test(env.MONGO_URI)) {
  throw Error("Demo catalog seeding requires a local development MongoDB");
}
try {
  await connectMongo();
  await ensureLandingStorefrontProducts();
  console.log("Demo catalog ready in " + env.MONGO_DB);
} finally {
  await disconnectMongo();
}
