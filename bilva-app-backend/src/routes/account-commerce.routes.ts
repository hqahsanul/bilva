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
  BilvaAddressModel,
  BilvaCartModel,
  BilvaCustomerModel,
  BilvaOrderItemModel,
  BilvaOrderModel,
  BilvaProductModel,
  BilvaWishlistModel,
  UserModel,
  logger,
} from "../lib/index.js";
import { enqueueOutbox } from "../lib/queue/outbox.js";
import { runIdempotent } from "../lib/commerce/idempotent.js";
import { productHref } from "../lib/crm/product-href.js";
import { ratesForOrderPricing } from "../lib/crm/sync-metal-rates.js";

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
  /** Price the shopper saw when the piece was added. Used only to detect a rate move. */
  shownUnitPrice: z.number().min(0).optional(),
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
  const found = await BilvaProductModel.find({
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
    metal?: string | null;
    category?: string | null;
    tags?: string[] | null;
    thumb?: string | null;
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
  const href = productHref({
    sku: product.sku,
    productType: product.productType,
    collectionName: product.collectionName,
    category: product.category,
    metal: product.metal,
    thumb: product.thumb,
    tags: product.tags,
  });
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
  const email =
    user.email.includes("@local.bilva") || user.email.includes("@local.bilwa")
      ? ""
      : user.email.trim().toLowerCase();
  const stablePhone = phone || `shopper:${user.pub_id}`;

  const existing = await BilvaCustomerModel.findOne(
    phone ? { phone } : email ? { $or: [{ email }, { phone: stablePhone }] } : { phone: stablePhone },
  );
  if (existing) return existing;

  try {
    const created = await BilvaCustomerModel.findOneAndUpdate(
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
    const raced = await BilvaCustomerModel.findOne(
      email ? { $or: [{ phone: stablePhone }, { email }] } : { phone: stablePhone },
    );
    if (!raced) throw err;
    return raced;
  }
}

async function nextOrderId() {
  const latest = await BilvaOrderModel.findOne({})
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

type PricedProduct = {
  sku: string;
  name: string;
  metal?: string | null;
  purity?: string | null;
  metalWeightG?: number | null;
  price: number;
  priceType?: string | null;
  detailLine?: string | null;
  metalLine?: string | null;
  photos?: Array<{ url: string; isCover?: boolean | null; sortOrder?: number | null }>;
  productType?: string | null;
  collectionName?: string | null;
};

function matchingRate(
  product: PricedProduct,
  rates: Array<{ metal: string; purity: string; ratePerGram: number }>,
) {
  const metal = (product.metal || "").toLowerCase();
  if (metal !== "gold" && metal !== "silver") return null;
  if (product.metalWeightG == null || product.metalWeightG <= 0) return null;
  const purity = (product.purity || "").toLowerCase();
  const hint = metal === "silver" ? "999" : purity.includes("22") ? "22" : "24";
  return (
    rates.find(
      (rate) => rate.metal.toLowerCase() === metal && rate.purity.toLowerCase().includes(hint),
    ) ?? null
  );
}

/** Gold and silver lines use the rate stored now. A shown price is only for the change note. */
function priceAtCurrentRate(
  product: PricedProduct,
  qty: number,
  shownUnitPrice: number | undefined,
  rates: Array<{ metal: string; purity: string; ratePerGram: number }>,
) {
  const rate = matchingRate(product, rates);
  const card = cardFromProduct(product, qty);
  if (!rate) {
    return {
      ...card,
      ratePerGram: null as number | null,
      purityLabel: "",
      changed: false,
      shownUnitPrice,
    };
  }
  const unitPrice = Math.round(rate.ratePerGram * (product.metalWeightG as number));
  const changed = shownUnitPrice != null && Math.abs(shownUnitPrice - unitPrice) >= 1;
  return {
    ...card,
    unitPrice,
    lineTotal: unitPrice * qty,
    price: formatInr(unitPrice),
    lineTotalLabel: formatInr(unitPrice * qty),
    ratePerGram: rate.ratePerGram,
    purityLabel: rate.purity,
    changed,
    shownUnitPrice,
  };
}

accountCommerceRouter.get(
  "/bag",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const cart = await BilvaCartModel.findOne({ customerId: customer._id }).lean();
    const lines = cart?.items ?? [];
    if (!lines.length) {
      res.json({ items: [] });
      return;
    }
    const found = await BilvaProductModel.find({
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
      await BilvaCartModel.findOneAndUpdate(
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
    const saved = await BilvaWishlistModel.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean();
    if (!saved.length) {
      res.json({ items: [] });
      return;
    }
    const products = await BilvaProductModel.find({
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
      const existing = await BilvaWishlistModel.find({ customerId: customer._id }).lean();
      const keep = new Set(skus);
      const remove = existing.filter((row) => !keep.has(row.sku)).map((row) => row._id);
      if (remove.length) await BilvaWishlistModel.deleteMany({ _id: { $in: remove } });
      if (skus.length) {
        await BilvaWishlistModel.bulkWrite(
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

const addressSchema = z.object({
  id: z.string().trim().min(1).max(40).optional(),
  label: z.string().trim().min(1).max(40),
  fullName: z.string().trim().min(2).max(120),
  addressLine1: z.string().trim().min(3).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pin: z.string().trim().regex(/^\d{6}$/),
  phone: z.string().trim().max(24).optional(),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  isDefault: z.boolean().optional(),
});

function serializeAddress(row: {
  pub_id: string;
  label: string;
  fullName: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city: string;
  state: string;
  pin: string;
  phone?: string | null;
  email?: string | null;
  isDefault?: boolean | null;
}) {
  const lines = [row.fullName, row.addressLine1, row.addressLine2, `${row.city}, ${row.state}`]
    .map((line) => (line || "").trim())
    .filter(Boolean);
  return {
    id: row.pub_id,
    label: row.label,
    fullName: row.fullName,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2 || "",
    landmark: row.landmark || "",
    city: row.city,
    state: row.state,
    pin: row.pin,
    phone: row.phone || "",
    email: row.email || "",
    isDefault: Boolean(row.isDefault),
    lines,
  };
}

accountCommerceRouter.get(
  "/addresses",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const rows = await BilvaAddressModel.find({ customerId: customer._id })
      .sort({ isDefault: -1, updatedAt: -1 })
      .lean();
    res.json({ items: rows.map(serializeAddress) });
  }),
);

accountCommerceRouter.put(
  "/addresses",
  validate({ body: z.object({ items: z.array(addressSchema).max(12) }) }),
  asyncHandler(async (req, res) => {
    const body = req.body as { items: Array<z.infer<typeof addressSchema>> };
    await runIdempotent(req, res, "account-addresses", async () => {
      const customer = await customerForShopper(req.authUserId!);
      const existing = await BilvaAddressModel.find({ customerId: customer._id }).lean();
      const keepIds = new Set(
        body.items.map((item) => item.id).filter((id): id is string => Boolean(id)),
      );
      const remove = existing.filter((row) => !keepIds.has(row.pub_id)).map((row) => row._id);
      if (remove.length) await BilvaAddressModel.deleteMany({ _id: { $in: remove } });

      const saved = [];
      for (const item of body.items) {
        const payload = {
          label: item.label,
          fullName: item.fullName,
          addressLine1: item.addressLine1,
          addressLine2: item.addressLine2 || "",
          landmark: item.landmark || "",
          city: item.city,
          state: item.state,
          pin: item.pin,
          phone: item.phone || "",
          email: item.email || "",
          isDefault: Boolean(item.isDefault),
        };
        if (item.id) {
          const updated = await BilvaAddressModel.findOneAndUpdate(
            { customerId: customer._id, pub_id: item.id },
            { $set: payload },
            { new: true },
          ).lean();
          if (updated) {
            saved.push(updated);
            continue;
          }
        }
        const created = await BilvaAddressModel.create({
          customerId: customer._id,
          ...payload,
        });
        saved.push(created.toObject());
      }

      if (saved.some((row) => row.isDefault)) {
        const defaultId = saved.find((row) => row.isDefault)!._id;
        await BilvaAddressModel.updateMany(
          { customerId: customer._id, _id: { $ne: defaultId } },
          { $set: { isDefault: false } },
        );
      }

      const rows = await BilvaAddressModel.find({ customerId: customer._id })
        .sort({ isDefault: -1, updatedAt: -1 })
        .lean();
      return { status: 200, body: { items: rows.map(serializeAddress) } };
    });
  }),
);

accountCommerceRouter.delete(
  "/addresses/:addressId",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const deleted = await BilvaAddressModel.findOneAndDelete({
      customerId: customer._id,
      pub_id: req.params.addressId,
    }).lean();
    if (!deleted) throw ApiError.notFound("Address not found.");
    res.json({ ok: true, id: deleted.pub_id });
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
      items: Array<{ sku: string; qty: number; shownUnitPrice?: number }>;
      shippingAddress: string;
      shippingAddressLines?: string[];
      pin: string;
      customerNote?: string;
    };
    await runIdempotent(req, res, "account-order", async () => {
      const customer = await customerForShopper(req.authUserId!);
      const merged = mergeLines(body.items);
      const shownBySku = new Map(
        body.items.filter((line) => line.shownUnitPrice != null).map((line) => [line.sku.trim(), line.shownUnitPrice as number]),
      );
      const products = await publishedBySku(merged.map((line) => line.sku));
      // Refresh from the third-party (or dummy) feed before locking the order price.
      const rates = await ratesForOrderPricing();
      const priced = merged.map((line) =>
        priceAtCurrentRate(products.get(line.sku)!, line.qty, shownBySku.get(line.sku), rates),
      );
      const missingRate = priced.find((line) => {
        const product = products.get(line.sku)!;
        const metal = (product.metal || "").toLowerCase();
        return (metal === "gold" || metal === "silver") && line.ratePerGram == null;
      });
      if (missingRate) {
        throw ApiError.businessRule("The current metal rate is unavailable, so this order cannot be placed.");
      }
      const totalAmount = priced.reduce((sum, line) => sum + line.lineTotal, 0);
      const changes = priced.filter((line) => line.changed);
      const rateNotice = changes.length
        ? changes
            .map((line) => {
              const from = formatInr(line.shownUnitPrice ?? 0);
              const to = formatInr(line.unitPrice);
              const rate = line.ratePerGram != null ? ` (${formatInr(line.ratePerGram)}/g)` : "";
              return `${line.title} moved from ${from} to ${to}${rate}. Placed at the updated rate.`;
            })
            .join(" ")
        : "";
      const metalLock = {
        pricedAt: new Date().toISOString(),
        lines: priced.map((line) => ({
          sku: line.sku,
          ratePerGram: line.ratePerGram,
          purity: line.purityLabel,
          unitPrice: line.unitPrice,
          shownUnitPrice: line.shownUnitPrice ?? null,
          changed: line.changed,
        })),
        notice: rateNotice || null,
      };

      let order: { _id: Types.ObjectId; orderId: string; paymentStatus: string; fulfilmentStatus: string } | null =
        null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const orderId = await nextOrderId();
        try {
          const created = await BilvaOrderModel.create({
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
            customerNote: [rateNotice, body.customerNote ?? ""].filter(Boolean).join(" ").slice(0, 800),
            metalLock,
          });
          order = created;
          break;
        } catch (err) {
          if (!isDuplicateKey(err) || attempt === 4) throw err;
        }
      }
      if (!order) throw ApiError.conflict("Could not allocate an order number");

      try {
        await BilvaOrderItemModel.insertMany(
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
        await BilvaOrderModel.deleteOne({ _id: order._id });
        throw err;
      }

      await BilvaCartModel.updateOne({ customerId: customer._id }, { $set: { items: [] } });
      await enqueueOutbox({
        eventId: `order:${order.orderId}`,
        kind: "order",
        aggregateId: order.orderId,
        payload: {
          orderId: order.orderId,
          totalAmount,
          paymentStatus: order.paymentStatus,
          fulfilmentStatus: order.fulfilmentStatus,
          lines: priced.map((line) => ({ sku: line.sku, qty: line.qty, lineTotal: line.lineTotal })),
        },
      }).catch((err) => {
        // The order is already stored. The dispatcher backfill enqueues it again.
        logger.warn("order outbox enqueue failed", { orderId: order.orderId, err: (err as Error).message });
      });
      return {
        status: 201,
        body: {
          orderId: order.orderId,
          paymentStatus: order.paymentStatus,
          fulfilmentStatus: order.fulfilmentStatus,
          totalLabel: formatInr(totalAmount),
          rateUpdated: changes.length > 0,
          rateNotice: rateNotice || null,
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
