import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

test("commerce API with an isolated database", { timeout: 180000 }, async (t) => {
  const db = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: "7.0.24", downloadDir: resolve("node_modules/.cache/mongodb-binaries") },
  });
  let disconnectStorefront: (() => Promise<void>) | undefined;
  t.after(async () => {
    await disconnectStorefront?.();
    await mongoose.disconnect();
    await db.stop();
  });
  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGO_URI: db.getUri(),
    MONGO_DB: "commerce_test",
    PAYMENT_PROVIDER: "simulation",
    JWT_ACCESS_SECRET: randomUUID(),
    JWT_REFRESH_SECRET: randomUUID(),
    RATE_LIMIT_DISABLED: "true",
    METAL_RATE_PROVIDER_URL: "",
    OTP_DELIVERY_URL: "",
    LANDING_REVALIDATE_URL: "",
  });
  const { buildApp } = await import("../src/app.js");
  const lib = await import("../src/lib/index.js");
  await lib.connectMongo();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const server = buildApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const address = server.address();
  if (!address || typeof address === "string") throw Error("HTTP server failed");
  const url = "http://127.0.0.1:" + address.port + "/api/v1";
  async function call(
    path: string,
    body?: unknown,
    token = "",
    method = body ? "POST" : "GET",
    key = randomUUID() as string,
    expected = 200,
  ) {
    const r = await fetch((path.startsWith("/crm") ? url : appUrl) + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": key,
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
    });
    const json = await r.json();
    if (expected) assert.equal(r.status, expected, path + " " + JSON.stringify(json.error));
    return { ...json, http: r.status };
  }
  const storefront = await import("../../bilva-app-backend/src/app.js");
  const shopperDb = await import("../../bilva-app-backend/src/lib/db/mongo.js");
  await shopperDb.connectMongo();
  disconnectStorefront = shopperDb.disconnectMongo;
  const appServer = storefront.buildApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => appServer.once("listening", resolve));
  t.after(() => appServer.close());
  const appAddress = appServer.address();
  if (!appAddress || typeof appAddress === "string") throw Error("App HTTP server failed");
  const appUrl = "http://127.0.0.1:" + appAddress.port + "/api/v1";
  const staff = await lib.UserModel.create({ name: "Staff", email: "staff@example.org", role: "admin" });
  const admin = lib.signAccess({ sub: staff.pub_id, role: "admin" });
  async function signup(email: string) {
    const input = { channel: "email", email };
    const { devCode } = await call("/auth/customer/start", input);
    const data = await call(
      "/auth/customer/signup",
      { ...input, name: "Shopper", code: devCode },
      "",
      "POST",
      randomUUID(),
      201,
    );
    await call("/auth/customer/verify", { ...input, code: devCode }, "", "POST", randomUUID(), 401);
    return data.accessToken;
  }
  const a = await signup("one@example.org"),
    b = await signup("two@example.org");
  const category = await call("/crm/categories", { name: "Gold coin" }, admin, "POST", randomUUID(), 201);
  const sku = "TEST-GOLD";
  const enq = await call(
    "/enquiries",
    {
      companyName: "Sample",
      contactName: "Customer",
      email: "team@example.org",
      phone: "9999999999",
      message: "Contact me",
      consent: true,
      file: { name: "test.pdf", data: Buffer.from("test content").toString("base64") },
    },
    "",
    "POST",
    randomUUID(),
    201,
  );
  const attachment = await fetch(url + "/crm/enquiries/" + enq.reference + "/attachment", {
    headers: { Authorization: "Bearer " + admin },
  });
  assert.equal(await attachment.text(), "test content");
  await call("/crm/settings", undefined, a, "GET", randomUUID(), 403);
  await call("/account/addresses", undefined, admin, "GET", randomUUID(), 403);
  const { id } = await call(
    "/crm/products/drafts",
    { sku, metal: "Gold", productType: "Gold coin", name: "Test coin", shortDescription: "One gram" },
    admin,
    "POST",
    randomUUID(),
    201,
  );
  const draft = "/crm/products/drafts/" + id;
  await call(
    draft + "/details",
    { metalWeightG: 1, purity: "18K (750)", stock: 2, packWeight: 20 },
    admin,
    "PATCH",
  );
  await call(
    draft + "/pricing",
    {
      metalRatePerGram: 9000,
      convenienceFee: 500,
      discountPercent: 10,
      saleEnabled: true,
      saleStarts: "2099-01-01",
    },
    admin,
    "PATCH",
  );
  const media = await call(draft + "/media", { photos: [{ url: "/test.jpg" }] }, admin, "PATCH");
  await call(draft + "/media", { photos: media.photos }, admin, "PATCH");
  await call(draft + "/publish", {}, admin);
  const product = () => lib.BilvaProductModel.findOne({ sku }).orFail();
  const stock = async () => (await product()).stock;
  const items = [{ sku, qty: 1 }];
  await call(draft + "/basics", { name: "Edited name" }, admin, "PATCH");
  assert.equal((await product()).name, "Test coin");
  assert.equal((await call(draft, undefined, admin)).name, "Edited name");
  await call(draft + "/publish", {}, admin);
  assert.equal((await product()).name, "Edited name");
  await call("/crm/products/" + sku, { sku: "DIFFERENT" }, admin, "PATCH", randomUUID(), 400);
  await call("/crm/categories/" + category.id, { enabled: false }, admin, "PATCH");
  await call("/account/quote", { items }, a, "POST", randomUUID(), 409);
  await call("/crm/categories/" + category.id, { enabled: true }, admin, "PATCH");
  for (const qty of [1, 2, 1]) await call("/account/bag", { items: [{ sku, qty }] }, a, "PUT");
  assert.equal((await call("/account/bag", undefined, a)).items[0].qty, 1);
  const addressBody = {
    label: "Home",
    fullName: "Test User",
    addressLine1: "Test Road",
    city: "Test",
    state: "Telangana",
    pin: "500001",
  };
  await call("/account/addresses", { items: [{ ...addressBody, isDefault: true }] }, a, "PUT");
  const repeated = await Promise.all([
    call("/account/wishlist", { skus: [sku] }, a, "PUT", "one-retry-key", 0),
    call("/account/wishlist", { skus: [sku] }, a, "PUT", "one-retry-key", 0),
  ]);
  assert.deepEqual(
    repeated.map((x) => x.http),
    [200, 200],
  );
  await call("/account/wishlist", { skus: [] }, a, "PUT", "one-retry-key", 409);
  const saved = await call("/account/addresses", { items: [{ ...addressBody, label: "Office" }] }, a, "PUT");
  assert.equal(saved.items.length, 2);
  assert.equal(saved.items[0].label, "Home");
  assert.equal((await call("/account/addresses", undefined, b)).items.length, 0);
  const quote = await call("/account/quote", { items }, a);
  assert.ok(quote.lines[0].ratePerGram < 10000);
  assert.equal(quote.total, Math.round((quote.lines[0].ratePerGram + 500) * 103) / 100);
  const catalog = await call("/catalog/products?skus=" + sku);
  assert.equal(catalog.items[0].numericPrice, quote.total);
  assert.equal(catalog.items[0].href, "/products/" + sku);
  const payload = {
    items,
    recipient: { name: "Gift Recipient", phone: "9999999999" },
    pin: "500001",
    shippingAddress: "Main Street",
    paymentMethod: "upi",
    termsAccepted: true,
    expectedTotal: quote.total,
  };
  const place = (token: string, key: string, input = payload) =>
    call("/account/orders", input, token, "POST", key, 0);
  const key = randomUUID();
  assert.equal((await place(a, key, { ...payload, expectedTotal: 1 })).http, 409);
  const first = await place(a, key);
  assert.equal(first.http, 201, JSON.stringify(first.error));
  assert.equal(first.deliveryMode, "manual");
  assert.equal(first.recipient.name, "Gift Recipient");
  assert.equal((await place(a, key)).orderId, first.orderId);
  assert.equal(await stock(), 1);
  const path = "/account/orders/" + first.orderId;
  await call(path, undefined, b, "GET", randomUUID(), 404);
  const crm = "/crm/orders/" + first.orderId;
  const dispatch = {
    courierName: "Manual",
    trackingNumber: "TRK1",
    dispatchDate: "2026-12-13",
    shippingService: "Manual",
  };
  await call(crm + "/dispatch", dispatch, admin, "POST", randomUUID(), 409);
  const action = (action: string) => call(path + "/actions", { action }, a);
  assert.equal((await action("simulate-failure")).paymentStatus, "Failed");
  const paid = await action("simulate-success");
  assert.equal(paid.paymentStatus, "Paid");
  assert.equal((await action("simulate-success")).transactionRef, paid.transactionRef);
  assert.equal((await call("/auth/customer/orders", undefined, a)).items[0].paymentStatus, "Paid");
  assert.equal((await call("/auth/customer/orders", undefined, b)).items.length, 0);
  assert.equal((await call(crm, undefined, admin)).metalLock.purity, "18K (750)");
  await call(crm + "/fulfilment", { fulfilmentStatus: "Packed" }, admin, "PATCH");
  await call(crm + "/dispatch", dispatch, admin);
  await call(crm + "/delivery", { fulfilmentStatus: "Delivered" }, admin, "PATCH");
  await action("request-return");
  await call(crm + "/actions", { action: "refund" }, admin);
  assert.equal(await stock(), 2);
  const pair = { ...payload, items: [{ sku, qty: 2 }], expectedTotal: quote.total * 2 };
  const race = await Promise.all([place(a, randomUUID(), pair), place(b, randomUUID(), pair)]);
  assert.deepEqual(race.map((x) => x.http).sort(), [201, 409]);
  assert.equal(await stock(), 0);
  assert.equal(await lib.BilvaOrderModel.countDocuments(), 2);
  assert.equal(await lib.BilvaOrderItemModel.countDocuments(), 2);
  const winner = race.find((o) => o.http === 201);
  await lib.BilvaOrderModel.updateOne({ orderId: winner.orderId }, { $set: { reservedUntil: new Date(0) } });
  const { expireReservations } = await import("../src/lib/commerce/orders.js");
  await Promise.all([expireReservations(), expireReservations()]);
  assert.equal(await stock(), 2);
  const store = {
    ...payload,
    customer: { name: "Test buyer", phone: "9444444444" },
    channel: "Store",
    packaging: 100,
    expectedTotal: quote.total + 100,
  };
  const storeKey = randomUUID();
  const sale = await call("/crm/orders", store, admin, "POST", storeKey, 201);
  assert.equal(sale.paymentLabel, "Pending");
  assert.equal((await call("/crm/orders", store, admin, "POST", storeKey, 201)).id, sale.id);
  assert.equal(await stock(), 1);
  await call(
    "/crm/orders",
    { ...store, items: [...items, ...items], expectedTotal: 2 * quote.total + 100 },
    admin,
    "POST",
    randomUUID(),
    409,
  );
  assert.equal(await stock(), 1);
  const salePath = "/crm/orders/" + sale.id;
  await lib.BilvaOrderModel.updateOne({ orderId: sale.id }, { $set: { paymentMode: "manual" } });
  await call(salePath + "/actions", { action: "simulate-success" }, admin, "POST", randomUUID(), 403);
  await call(salePath + "/actions", { action: "confirm", reference: "RECEIPT-1" }, admin);
  await call("/crm/orders/bulk/ready-to-pack", { orderIds: [sale.id] }, admin);
  await call(salePath + "/fulfilment", { fulfilmentStatus: "Packing" }, admin, "PATCH", randomUUID(), 409);
  await call(salePath + "/actions", { action: "refund", reference: "REFUND-1" }, admin);
  assert.equal(await stock(), 2);
  const { BilvaCartModel } = await import("../../bilva-app-backend/src/lib/models/bilva-cart.model.js");
  const orig = BilvaCartModel.updateOne;
  const failedKey = randomUUID();
  try {
    BilvaCartModel.updateOne = (() => {
      throw Error("test-only cart outage");
    }) as typeof orig;
    assert.equal((await place(a, failedKey)).http, 500);
    assert.equal(await stock(), 2);
    assert.equal(await lib.BilvaOrderModel.countDocuments(), 3);
  } finally {
    BilvaCartModel.updateOne = orig;
  }
  assert.equal((await place(a, failedKey)).http, 201);
  assert.equal(await stock(), 1);

  const { ensureLandingStorefrontProducts } = await import("../src/lib/crm/content-bootstrap.js");
  const search = async () => call("/catalog/products?collection=search");
  assert.equal((await search()).items.length, 1);
  await ensureLandingStorefrontProducts();
  const seeded = await search();
  assert.equal(seeded.items.length, 18);
  assert.equal(seeded.categories.length, 7);
  const demo = seeded.items.find((p: {sku:string}) => p.sku === "BLW-HOME-GC");
  assert.equal(demo.categoryId, seeded.categories.find((c: {name:string}) => c.name === "Coins").pub_id);
  await lib.BilvaProductModel.updateOne({sku: demo.sku}, {$set:{name:"Edited demo", stock:0}});
  await ensureLandingStorefrontProducts();
  assert.equal((await search()).items.length, 17);
  assert.equal((await lib.BilvaProductModel.findOne({sku:demo.sku}).orFail()).name, "Edited demo");
  await call("/crm/categories/" + demo.categoryId, {enabled:false}, admin, "PATCH");
  const disabled = await search();
  assert.ok(!disabled.categories.some((c: {name:string}) => c.name === "Coins"));
  assert.ok(!disabled.items.some((p: {category:string}) => p.category === "Coins"));
});
