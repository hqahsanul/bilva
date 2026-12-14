import { env } from "./lib/config/env.js";
import { connectMongo, disconnectMongo } from "./lib/db/mongo.js";
import { ensureLandingStorefrontProducts } from "./lib/crm/content-bootstrap.js";

try {
  await connectMongo();
  await ensureLandingStorefrontProducts();
  console.log("Demo catalog ready in " + env.MONGO_DB);
} finally {
  await disconnectMongo();
}
