import { Router } from "express";
import { z } from "zod";
import type { Types } from "mongoose";
import {
  ApiError,
  asyncHandler,
  rateLimit,
  requireAuth,
  requireRole,
  validate,
  BilwaCartModel,
  BilwaCustomerModel,
  BilwaOrderItemModel,
  BilwaOrderModel,
  BilwaProductModel,
  BilwaWishlistModel,
  UserModel,
} from "../lib/index.js";
import { runIdempotent } from "../lib/commerce/idempotent.js";

export const accountCommerceRouter = Router();

const shopperLimit = rateLimit({
  bucket: "account-commerce",
  windowSeconds: 60,
  max: 30,
  keyResolver: (req) => req.user?.sub ?? req.ip ?? "anon",
});

accountCommerceRouter.use(requireAuth, requireRole("shopper"), shopperLimit);
accountCommerceRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

const lineSchema = z.object({
  sku: z.string().trim().min(1).max(40),
  qty: z.number().int().min(1).max(20),
});

function formatInr(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function isDuplicateKey(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: number }).code === 11000;
}

/** Collapse repeated SKUs so a bag or wishlist cannot store the same piece twice. */
function mergeLines(lines: Array<{ sku: string; qty: number }>) {
  const bySku = new Map<string, number>();
  for (const line of lines) {
    const sku = line.sku.trim();
    bySku.set(sku, Math.min(20, (bySku.get(sku) ?? 0) + line.qty));
  }
  return [...bySku.entries()].map(([sku, qty]) => ({ sku, qty }));
}

async function publishedBySku(skus: string[]) {
  const found = await BilwaProductModel.find({
    sku: { $in: skus },
    status: "Published",
  }).lean();
  const bySku = new Map(found.map((product) => [product.sku, product]));
  const missing = skus.filter((sku) => !bySku.has(sku));
  if (missing.length) {
    throw ApiError.badRequest("One or more pieces are not available", { skus: missing });
  }
  return bySku;
}

function cardFromProduct(
  product: {
    sku: string;
    name: string;
    detailLine?: string | null;
    metalLine?: string | null;
    price: number;
    purity?: string | null;
    metalWeightG?: number | null;
    photos?: Array<{ url: string; isCover?: boolean | null; sortOrder?: number | null }>;
    productType?: string | null;
    collectionName?: string | null;
  },
  qty: number,
) {
  const photos = [...(product.photos ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );
  const cover = photos.find((photo) => photo.isCover) ?? photos[0];
  const subtitle = [product.metalLine, product.purity, product.metalWeightG != null ? `${product.metalWeightG} g` : null]
    .filter(Boolean)
    .join(" · ") || product.detailLine || "";
  const type = (product.productType || product.collectionName || "").toLowerCase();
  const href = type.includes("silver")
    ? `/gold-silver/lakshmi-silver-coin?sku=${encodeURIComponent(product.sku)}`
    : type.includes("rudrak")
      ? `/rudraksh/five-mukhi?sku=${encodeURIComponent(product.sku)}`
      : `/gold-silver/lakshmi-gold-coin?sku=${encodeURIComponent(product.sku)}`;
  return {
    sku: product.sku,
    qty,
    title: product.name,
    subtitle,
    unitPrice: product.price,
    lineTotal: product.price * qty,
    price: formatInr(product.price),
    lineTotalLabel: formatInr(product.price * qty),
    imageSrc: cover?.url || "/images/bilva/bestseller-gold-coin-master.webp",
    imageAlt: product.name,
    href,
    purity: product.purity || "",
    weight: product.metalWeightG != null ? `${product.metalWeightG} g` : "",
  };
}

/**
 * One CRM customer per shopper. Phone wins, then email, then a stable shopper key.
 * A parallel sign-in that hits the unique email index re-reads instead of inserting a second row.
 */
async function customerForShopper(userId: Types.ObjectId) {
  const user = await UserModel.findById(userId).lean<{
    pub_id: string;
    name: string;
    phone?: string | null;
    email: string;
  } | null>();
  if (!user) throw ApiError.unauthorized();

  const phone = user.phone?.trim() || "";
  const email = user.email.includes("@local.bilwa") ? "" : user.email.trim().toLowerCase();
  const stablePhone = phone || `shopper:${user.pub_id}`;

  const existing = await BilwaCustomerModel.findOne(
    phone ? { phone } : email ? { $or: [{ email }, { phone: stablePhone }] } : { phone: stablePhone },
  );
  if (existing) return existing;

  try {
    const created = await BilwaCustomerModel.findOneAndUpdate(
      { phone: stablePhone },
      {
        $setOnInsert: {
          name: user.name || "Bilva customer",
          phone: stablePhone,
          verified: true,
          ...(email ? { email } : {}),
        },
      },
      { upsert: true, new: true },
    );
    if (!created) throw ApiError.conflict("Could not open the customer record");
    return created;
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    const raced = await BilwaCustomerModel.findOne(
      email ? { $or: [{ phone: stablePhone }, { email }] } : { phone: stablePhone },
    );
    if (!raced) throw err;
    return raced;
  }
}

async function nextOrderId() {
  const latest = await BilwaOrderModel.findOne({})
    .sort({ orderId: -1 })
    .select("orderId")
    .lean<{ orderId: string } | null>();
  let next = 102436;
  if (latest?.orderId) {
    const match = /^BLW(\d+)$/i.exec(latest.orderId);
    if (match) next = Math.max(next, Number(match[1]) + 1);
  }
  return `BLW${String(next).padStart(6, "0")}`;
}

accountCommerceRouter.get(
  "/bag",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const cart = await BilwaCartModel.findOne({ customerId: customer._id }).lean();
    const lines = cart?.items ?? [];
    if (!lines.length) {
      res.json({ items: [] });
      return;
    }
    const found = await BilwaProductModel.find({
      sku: { $in: lines.map((line) => line.sku) },
      status: "Published",
    }).lean();
    const products = new Map(found.map((product) => [product.sku, product]));
    const items = lines
      .filter((line) => products.has(line.sku))
      .map((line) => cardFromProduct(products.get(line.sku)!, line.qty));
    res.json({ items });
  }),
);

accountCommerceRouter.put(
  "/bag",
  validate({ body: z.object({ items: z.array(lineSchema).max(30) }) }),
  asyncHandler(async (req, res) => {
    const body = req.body as { items: Array<{ sku: string; qty: number }> };
    await runIdempotent(req, res, "account-bag", async () => {
      const customer = await customerForShopper(req.authUserId!);
      const merged = mergeLines(body.items);
      if (merged.length) await publishedBySku(merged.map((line) => line.sku));
      await BilwaCartModel.findOneAndUpdate(
        { customerId: customer._id },
        { $set: { items: merged } },
        { upsert: true, new: true },
      );
      const products = merged.length
        ? await publishedBySku(merged.map((line) => line.sku))
        : new Map();
      return {
        status: 200,
        body: {
          items: merged.map((line) => cardFromProduct(products.get(line.sku)!, line.qty)),
        },
      };
    });
  }),
);

accountCommerceRouter.get(
  "/wishlist",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const saved = await BilwaWishlistModel.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean();
    if (!saved.length) {
      res.json({ items: [] });
      return;
    }
    const products = await BilwaProductModel.find({
      sku: { $in: saved.map((row) => row.sku) },
      status: "Published",
    }).lean();
    const bySku = new Map(products.map((product) => [product.sku, product]));
    res.json({
      items: saved
        .filter((row) => bySku.has(row.sku))
        .map((row) => cardFromProduct(bySku.get(row.sku)!, 1)),
    });
  }),
);

accountCommerceRouter.put(
  "/wishlist",
  validate({ body: z.object({ skus: z.array(z.string().trim().min(1).max(40)).max(50) }) }),
  asyncHandler(async (req, res) => {
    const skus = [...new Set((req.body as { skus: string[] }).skus.map((sku) => sku.trim()))];
    await runIdempotent(req, res, "account-wishlist", async () => {
      const customer = await customerForShopper(req.authUserId!);
      if (skus.length) await publishedBySku(skus);
      const existing = await BilwaWishlistModel.find({ customerId: customer._id }).lean();
      const keep = new Set(skus);
      const remove = existing.filter((row) => !keep.has(row.sku)).map((row) => row._id);
      if (remove.length) await BilwaWishlistModel.deleteMany({ _id: { $in: remove } });
      if (skus.length) {
        await BilwaWishlistModel.bulkWrite(
          skus.map((sku) => ({
            updateOne: {
              filter: { customerId: customer._id, sku },
              update: { $setOnInsert: { customerId: customer._id, sku } },
              upsert: true,
            },
          })),
        );
      }
      const products = skus.length ? await publishedBySku(skus) : new Map();
      return {
        status: 200,
        body: { items: skus.map((sku) => cardFromProduct(products.get(sku)!, 1)) },
      };
    });
  }),
);

accountCommerceRouter.post(
  "/orders",
  validate({
    body: z.object({
      items: z.array(lineSchema).min(1).max(30),
      shippingAddress: z.string().trim().min(5).max(500),
      shippingAddressLines: z.array(z.string().trim().max(200)).max(8).optional(),
      pin: z.string().trim().regex(/^\d{6}$/),
      customerNote: z.string().trim().max(300).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as {
      items: Array<{ sku: string; qty: number }>;
      shippingAddress: string;
      shippingAddressLines?: string[];
      pin: string;
      customerNote?: string;
    };
    await runIdempotent(req, res, "account-order", async () => {
      const customer = await customerForShopper(req.authUserId!);
      const merged = mergeLines(body.items);
      const products = await publishedBySku(merged.map((line) => line.sku));
      const priced = merged.map((line) => cardFromProduct(products.get(line.sku)!, line.qty));
      const totalAmount = priced.reduce((sum, line) => sum + line.lineTotal, 0);

      let order: { _id: Types.ObjectId; orderId: string; paymentStatus: string; fulfilmentStatus: string } | null =
        null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const orderId = await nextOrderId();
        try {
          const created = await BilwaOrderModel.create({
            orderId,
            customerId: customer._id,
            channel: "Website",
            paymentStatus: "Pending",
            fulfilmentStatus: "New",
            totalAmount,
            packaging: 0,
            insurance: 0,
            shippingAddress: body.shippingAddress,
            shippingAddressLines: body.shippingAddressLines ?? [],
            pin: body.pin,
            customerNote: body.customerNote ?? "",
          });
          order = created;
          break;
        } catch (err) {
          if (!isDuplicateKey(err) || attempt === 4) throw err;
        }
      }
      if (!order) throw ApiError.conflict("Could not allocate an order number");

      try {
        await BilwaOrderItemModel.insertMany(
          priced.map((line) => ({
            orderId: order!._id,
            sku: line.sku,
            name: line.title,
            subtitle: line.subtitle,
            purity: line.purity,
            weight: line.weight,
            qty: line.qty,
            unitPrice: line.unitPrice,
            lineTotal: line.lineTotal,
          })),
        );
      } catch (err) {
        await BilwaOrderModel.deleteOne({ _id: order._id });
        throw err;
      }

      await BilwaCartModel.updateOne({ customerId: customer._id }, { $set: { items: [] } });
      return {
        status: 201,
        body: {
          orderId: order.orderId,
          paymentStatus: order.paymentStatus,
          fulfilmentStatus: order.fulfilmentStatus,
          totalLabel: formatInr(totalAmount),
          items: priced.map((line) => ({
            sku: line.sku,
            name: line.title,
            subtitle: line.subtitle,
            qty: line.qty,
            lineTotalLabel: line.lineTotalLabel,
          })),
        },
      };
    });
  }),
);
