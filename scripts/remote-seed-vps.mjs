/**
 * Seed remote VPS CMS + storefront products + MinIO images via public API/MinIO.
 * Usage (from repo root, with root .env loaded by the shell):
 *   node scripts/remote-seed-vps.mjs
 */
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "../bilwa-backend/package.json"),
);
const jwt = require("jsonwebtoken");
const { S3Client, PutObjectCommand, HeadObjectCommand } = require("@aws-sdk/client-s3");

const API =
  process.env.LANDING_SEED_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://37.27.0.200:8410/api/v1";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = path.join(ROOT, "landing-page", "public");
const PUBLIC_BASE =
  process.env.S3_PUBLIC_URL?.replace(/\/$/, "") || "http://37.27.0.200:8900/bilwa";
const S3_ENDPOINT = process.env.S3_PRESIGN_ENDPOINT || "http://37.27.0.200:8900";
const ACCESS_KEY =
  process.env.S3_ACCESS_KEY_ID || process.env.MINIO_ROOT_USER || "bilwa";
const SECRET_KEY =
  process.env.S3_SECRET_ACCESS_KEY ||
  process.env.MINIO_ROOT_PASSWORD ||
  "bilwa_minio_change_me";

const IMAGE_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
};

const PRODUCTS = [
  {
    sku: "BLW-HOME-GC",
    name: "Heritage Gold Coin",
    category: "Coins",
    detailLine: "Gold · 24K 999",
    metalLine: "Metal wt: 5g",
    thumb: "gcoin",
    stock: 24,
    price: 62250,
    priceType: "Live-rate",
    packWeight: 85,
    box: "12 × 10 × 3 cm",
    hsn: "7118",
    documentation: "Ready",
    status: "Published",
    purity: "24K (999)",
    metalWeightG: 5,
    metal: "Gold",
    productType: "Gold coin",
    collectionName: "Best sellers",
    featuredOnStorefront: true,
    photo: "/images/bilva/bestseller-gold-coin-master.webp",
  },
  {
    sku: "BLW-HOME-SC",
    name: "Silver Keepsake Coin",
    category: "Coins",
    detailLine: "Silver · 999",
    metalLine: "Metal wt: 10g",
    thumb: "scoin",
    stock: 40,
    price: 1650,
    priceType: "Live-rate",
    packWeight: 65,
    box: "10 × 8 × 3 cm",
    hsn: "7118",
    documentation: "Ready",
    status: "Published",
    purity: "999",
    metalWeightG: 10,
    metal: "Silver",
    productType: "Silver coin",
    collectionName: "Best sellers",
    featuredOnStorefront: true,
    photo: "/images/bilva/bestseller-silver-coin-master.webp",
  },
  {
    sku: "BLW-HOME-GB",
    name: "Bilva Gold Bar",
    category: "Bars",
    detailLine: "Gold · 24K 999",
    metalLine: "Metal wt: 2g",
    thumb: "gbar",
    stock: 36,
    price: 24900,
    priceType: "Live-rate",
    packWeight: 40,
    box: "10 × 6 × 2 cm",
    hsn: "7108",
    documentation: "Ready",
    status: "Published",
    purity: "24K (999)",
    metalWeightG: 2,
    metal: "Gold",
    productType: "Gold bar",
    collectionName: "Best sellers",
    featuredOnStorefront: true,
    photo: "/images/bilva/bestseller-gold-bar-master.webp",
  },
  {
    sku: "BLW-HOME-RD",
    name: "Rudraksh Bracelet",
    category: "Spiritual",
    detailLine: "Rudraksha",
    metalLine: "Natural beads",
    thumb: "rud",
    stock: 20,
    price: 2450,
    priceType: "Fixed",
    packWeight: 30,
    box: "12 × 8 × 3 cm",
    hsn: "0602",
    documentation: "Ready",
    status: "Published",
    productType: "Rudraksha",
    collectionName: "Best sellers",
    featuredOnStorefront: true,
    photo: "/images/bilva/bestseller-rudraksh-bracelet-master.webp",
  },
  {
    sku: "BLW-SIG-HG",
    name: "The Heritage Gold Coin",
    category: "Coins",
    detailLine: "Gold · 24K 999",
    metalLine: "Metal wt: 5g",
    thumb: "gcoin",
    stock: 18,
    price: 62250,
    priceType: "Live-rate",
    packWeight: 85,
    box: "12 × 10 × 3 cm",
    hsn: "7118",
    documentation: "Ready",
    status: "Published",
    purity: "24K (999)",
    metalWeightG: 5,
    metal: "Gold",
    productType: "Gold coin",
    collectionName: "Signature",
    featuredOnStorefront: true,
    photo: "/images/bilva/signature-heritage-gold-tree-2x.webp",
  },
  {
    sku: "BLW-SIG-FG",
    name: "The First Gold Coin",
    category: "Coins",
    detailLine: "Gold · 24K 999",
    metalLine: "Metal wt: 0.5g",
    thumb: "gcoin",
    stock: 30,
    price: 6225,
    priceType: "Live-rate",
    packWeight: 40,
    box: "8 × 6 × 2 cm",
    hsn: "7118",
    documentation: "Ready",
    status: "Published",
    purity: "24K (999)",
    metalWeightG: 0.5,
    metal: "Gold",
    productType: "Gold coin",
    collectionName: "Signature",
    featuredOnStorefront: true,
    photo: "/images/bilva/signature-first-gold-coin-2x.webp",
  },
  {
    sku: "BLW-SIG-SC",
    name: "Silver Keepsake Coin",
    category: "Coins",
    detailLine: "Silver · 999",
    metalLine: "Metal wt: 10g",
    thumb: "scoin",
    stock: 28,
    price: 1650,
    priceType: "Live-rate",
    packWeight: 65,
    box: "10 × 8 × 3 cm",
    hsn: "7118",
    documentation: "Ready",
    status: "Published",
    purity: "999",
    metalWeightG: 10,
    metal: "Silver",
    productType: "Silver coin",
    collectionName: "Signature",
    featuredOnStorefront: true,
    photo: "/images/bilva/signature-silver-peacock-coin-2x.webp",
  },
  {
    sku: "BLW-SIG-GS",
    name: "The Celebration Gift Set",
    category: "Gifting",
    detailLine: "Curated gift set",
    metalLine: "Assorted",
    thumb: "gift",
    stock: 12,
    price: 15900,
    priceType: "Fixed",
    packWeight: 320,
    box: "20 × 15 × 7 cm",
    hsn: "7114",
    documentation: "Ready",
    status: "Published",
    productType: "Gift set",
    collectionName: "Signature",
    featuredOnStorefront: true,
    photo: "/images/bilva/signature-celebration-gift-set-2x.webp",
  },
];

const s3 = new S3Client({
  region: process.env.S3_REGION || "us-east-1",
  endpoint: S3_ENDPOINT,
  forcePathStyle: true,
  credentials: { accessKeyId: ACCESS_KEY, secretAccessKey: SECRET_KEY },
});

function publicUrlFor(key) {
  return `${PUBLIC_BASE}/${key.replace(/^\//, "")}`;
}

async function api(token, method, route, body) {
  const res = await fetch(`${API}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(`${method} ${route} -> ${res.status}`);
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

async function getAdminToken() {
  await fetch(`${API}/auth/admin/start`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL }),
  });
  const otpRes = await fetch(`${API}/auth/admin/verify-otp`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL,
      code: process.env.ADMIN_STATIC_OTP,
    }),
  });
  const otpJson = await otpRes.json();
  if (!otpJson.challenge_token) {
    throw new Error(`OTP failed: ${JSON.stringify(otpJson)}`);
  }
  const { sub } = jwt.decode(otpJson.challenge_token);
  return jwt.sign(
    { sub, role: "admin" },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: Number(process.env.JWT_ACCESS_TTL || 86400) },
  );
}

function toPublicImagePath(value) {
  if (typeof value !== "string") return null;
  if (value.startsWith("/images/")) return value;
  try {
    if (value.startsWith("http://") || value.startsWith("https://")) {
      const pathname = new URL(value).pathname;
      if (pathname.startsWith("/images/")) return pathname;
    }
  } catch {
    /* ignore */
  }
  return null;
}

async function ensureObject(sourcePath) {
  const key = `media/landing${sourcePath.replace(/^\/images/, "")}`;
  try {
    await s3.send(
      new HeadObjectCommand({
        Bucket: process.env.S3_BUCKET || "bilwa",
        Key: key,
      }),
    );
    return publicUrlFor(key);
  } catch {
    /* upload */
  }
  const file = path.join(ASSETS, sourcePath.replace(/^\//, ""));
  const ext = path.extname(file).toLowerCase();
  const mime = IMAGE_TYPES[ext];
  if (!mime) throw new Error(`Unsupported image type: ${sourcePath}`);
  const body = await fs.readFile(file);
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET || "bilwa",
      Key: key,
      Body: body,
      ContentType: mime,
    }),
  );
  return publicUrlFor(key);
}

async function rewriteValue(value, stats) {
  if (typeof value === "string") {
    if (value.includes("/media/landing/")) return value;
    const sourcePath = toPublicImagePath(value);
    if (!sourcePath) return value;
    try {
      const url = await ensureObject(sourcePath);
      if (url !== value) stats.images += 1;
      return url;
    } catch (err) {
      console.warn("skip image", sourcePath, err.message);
      return value;
    }
  }
  if (Array.isArray(value)) {
    const next = [];
    for (const item of value) next.push(await rewriteValue(item, stats));
    return next;
  }
  if (value && typeof value === "object") {
    const next = {};
    for (const [k, v] of Object.entries(value)) {
      next[k] = await rewriteValue(v, stats);
    }
    return next;
  }
  return value;
}

async function main() {
  console.log("API", API);
  console.log("MinIO", S3_ENDPOINT, "public", PUBLIC_BASE);
  const token = await getAdminToken();
  console.log("auth ok");

  try {
    const seeded = await api(token, "POST", "/crm/landing-content/seed", {});
    console.log("seed", {
      created: seeded.created,
      skipped: seeded.skipped,
      items: seeded.items?.length,
    });
  } catch (err) {
    console.error("seed failed", err.status, err.body);
  }

  try {
    const imported = await api(token, "POST", "/crm/landing-content/import-media", {});
    console.log("server import-media", imported);
  } catch (err) {
    console.warn("server import-media failed (will upload from local)", err.status, err.body);
  }

  const list = await api(token, "GET", "/crm/landing-content");
  const stats = { images: 0, sections: 0, productsCreated: 0, productsUpdated: 0 };

  for (const item of list.items || []) {
    const nextPayload = await rewriteValue(item.payload || {}, stats);
    const before = JSON.stringify(item.payload || {});
    const after = JSON.stringify(nextPayload);
    if (before === after) continue;
    await api(token, "PATCH", `/crm/landing-content/${item.id}`, {
      payload: nextPayload,
    });
    stats.sections += 1;
    console.log("patched section", item.pageKey, item.sectionKey);
  }

  for (const product of PRODUCTS) {
    const photoUrl = await ensureObject(product.photo);
    const { photo, ...rest } = product;
    const body = {
      ...rest,
      photos: [
        {
          url: photoUrl,
          caption: product.name,
          isCover: true,
          sortOrder: 0,
        },
      ],
    };
    try {
      await api(token, "POST", "/crm/products", body);
      stats.productsCreated += 1;
      console.log("created product", product.sku);
    } catch (err) {
      if (err.status === 409) {
        await api(token, "PATCH", `/crm/products/${product.sku}`, body);
        stats.productsUpdated += 1;
        console.log("updated product", product.sku);
      } else {
        console.error("product failed", product.sku, err.status, err.body);
      }
    }
  }

  // Ensure home shelves resolve these SKUs
  const home = (list.items || []).filter((i) => i.pageKey === "home");
  const shelfSkus = {
    "best-sellers": ["BLW-HOME-GC", "BLW-HOME-SC", "BLW-HOME-GB", "BLW-HOME-RD"],
    signature: ["BLW-SIG-HG", "BLW-SIG-FG", "BLW-SIG-SC", "BLW-SIG-GS"],
  };
  for (const section of home) {
    if (section.type !== "product_shelf") continue;
    const skus = shelfSkus[section.sectionKey];
    if (!skus) continue;
    const payload = {
      ...(section.payload || {}),
      productSkus: skus,
      ...(section.sectionKey === "signature" ? { featuredSku: "BLW-SIG-HG" } : {}),
    };
    await api(token, "PATCH", `/crm/landing-content/${section.id}`, { payload });
    console.log("shelf skus", section.sectionKey, skus.join(","));
  }

  const catalog = await fetch(
    `${API}/catalog/products?skus=${PRODUCTS.map((p) => p.sku).join(",")}`,
  ).then((r) => r.json());
  const homePublic = await fetch(`${API}/landing/content?page=home`).then((r) => r.json());
  const sample = JSON.stringify(homePublic.items?.[0]?.payload || {}).slice(0, 200);

  console.log("done", {
    ...stats,
    catalogItems: catalog.items?.length,
    homeSections: homePublic.items?.length,
    homeSampleHasMinio: sample.includes("8900") || sample.includes("/media/landing/"),
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
