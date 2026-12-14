import { env } from "../src/lib/config/env.js";
import { connectMongo, disconnectMongo } from "../src/lib/db/mongo.js";
import { ensureLandingStorefrontProducts } from "../src/lib/crm/content-bootstrap.js";
try {
    await connectMongo();
    await ensureLandingStorefrontProducts();
    console.log("Demo catalog ready in " + env.MONGO_DB);
}
finally {
    await disconnectMongo();
}
//# sourceMappingURL=seed-catalog.js.map