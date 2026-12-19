import { Router } from "express";
import { z } from "zod";
import { customerForShopper } from "../lib/commerce/orders.js";
import {
  ApprovalModel,
  CampaignModel,
  GiftCardModel,
  ProductionModel,
  QuoteModel,
  RewardModel,
  STATIC_COURIERS,
  STATIC_INSIGHTS,
  VaultAccountModel,
  VaultTxnModel,
  buyVaultGold,
  redeemGiftCard,
  rewardSnapshot,
  sellVaultGold,
  serviceability,
  vaultSnapshot,
  verifyPanStatic,
} from "../lib/crm/static-commerce.js";
import { BilvaCustomerModel, BilvaInvoiceModel, BilvaOrderModel } from "../lib/models/index.js";
import { ApiError, asyncHandler, rateLimit, requireAuth, requireRole, validate } from "../lib/index.js";

export const accountStaticRouter = Router();
accountStaticRouter.use(requireAuth, requireRole("shopper"));

accountStaticRouter.get(
  "/vault",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    res.json(await vaultSnapshot(customer._id));
  }),
);
accountStaticRouter.post(
  "/vault/buy",
  validate({ body: z.object({ amount: z.number().positive().max(5000000) }) }),
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    res.status(201).json(await buyVaultGold(customer._id, req.body.amount));
  }),
);
accountStaticRouter.post(
  "/vault/sell",
  validate({ body: z.object({ grams: z.number().positive().max(1000) }) }),
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    res.status(201).json(await sellVaultGold(customer._id, req.body.grams));
  }),
);
accountStaticRouter.get(
  "/rewards",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    res.json(await rewardSnapshot(customer._id));
  }),
);
accountStaticRouter.post(
  "/kyc",
  validate({ body: z.object({ pan: z.string().trim().min(10).max(10) }) }),
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    res.json(await verifyPanStatic(customer._id, req.body.pan));
  }),
);
accountStaticRouter.post(
  "/gift-cards/redeem",
  validate({ body: z.object({ code: z.string().trim().min(3).max(40) }) }),
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    res.json(await redeemGiftCard(customer._id, req.body.code));
  }),
);
accountStaticRouter.get(
  "/invoices/:orderId",
  asyncHandler(async (req, res) => {
    const customer = await customerForShopper(req.authUserId!);
    const order = await BilvaOrderModel.findOne({ orderId: req.params.orderId, customerId: customer._id })
      .select("orderId")
      .lean();
    if (!order) throw ApiError.notFound("Invoice not found");
    const invoice = await BilvaInvoiceModel.findOne({ orderId: order.orderId }).lean();
    if (!invoice) throw ApiError.notFound("Invoice not found");
    res.json({
      ...invoice,
      id: invoice.pub_id,
      irn: "IRN-STATIC-" + invoice.orderId,
      qrNote: "Sample QR. A live e-invoice system is not connected.",
      emailStatus: "Not emailed (static)",
    });
  }),
);

export const crmStaticRouter = Router();
crmStaticRouter.use(requireAuth, requireRole("staff", "admin"));

crmStaticRouter.get(
  "/vault",
  asyncHandler(async (_req, res) => {
    const accounts = await VaultAccountModel.find({}).sort({ updatedAt: -1 }).limit(100).lean();
    const customers = await BilvaCustomerModel.find({ _id: { $in: accounts.map((a) => a.customerId) } })
      .select("name")
      .lean();
    const names = new Map(customers.map((c) => [String(c._id), c.name]));
    const txns = await VaultTxnModel.find({}).sort({ createdAt: -1 }).limit(30).lean();
    res.json({
      accounts: accounts.map((a) => ({
        id: a.pub_id,
        customer: names.get(String(a.customerId)) || "Customer",
        balanceGrams: a.balanceGrams,
      })),
      transactions: txns.map((t) => ({ id: t.pub_id, type: t.type, grams: t.grams, amount: t.amount, createdAt: t.createdAt })),
    });
  }),
);

crmStaticRouter.get(
  "/rewards",
  asyncHandler(async (_req, res) => {
    const [accounts, cards] = await Promise.all([
      RewardModel.find({}).sort({ updatedAt: -1 }).limit(100).lean(),
      GiftCardModel.find({}).sort({ createdAt: -1 }).lean(),
    ]);
    const customers = await BilvaCustomerModel.find({ _id: { $in: accounts.map((a) => a.customerId) } })
      .select("name")
      .lean();
    const names = new Map(customers.map((c) => [String(c._id), c.name]));
    res.json({
      accounts: accounts.map((a) => ({
        id: a.pub_id,
        customer: names.get(String(a.customerId)) || "Customer",
        points: a.points,
        wallet: a.wallet,
        referralCode: a.referralCode,
        kycStatus: a.kycStatus,
      })),
      giftCards: cards.map((c) => ({ id: c.pub_id, code: c.code, balance: c.balance, active: c.active })),
    });
  }),
);
crmStaticRouter.post(
  "/gift-cards",
  validate({ body: z.object({ code: z.string().trim().min(3).max(40), balance: z.number().positive().max(1000000) }) }),
  asyncHandler(async (req, res) => {
    const card = await GiftCardModel.create({ code: req.body.code.toUpperCase(), balance: req.body.balance, active: true });
    res.status(201).json({ id: card.pub_id, code: card.code, balance: card.balance, active: true });
  }),
);

crmStaticRouter.get(
  "/campaigns",
  asyncHandler(async (_req, res) => {
    const items = await CampaignModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({
      items: items.map((c) => ({
        id: c.pub_id,
        name: c.name,
        channel: c.channel,
        audience: c.audience,
        message: c.message,
        status: c.status,
        sentCount: c.sentCount,
      })),
    });
  }),
);
crmStaticRouter.post(
  "/campaigns",
  validate({
    body: z.object({
      name: z.string().trim().min(2).max(120),
      channel: z.enum(["email", "sms", "whatsapp"]),
      audience: z.string().trim().min(2).max(160),
      message: z.string().trim().min(2).max(1000),
    }),
  }),
  asyncHandler(async (req, res) => {
    const row = await CampaignModel.create(req.body);
    res.status(201).json({ id: row.pub_id, status: row.status });
  }),
);
crmStaticRouter.post(
  "/campaigns/:id/send",
  asyncHandler(async (req, res) => {
    const row = await CampaignModel.findOne({ pub_id: req.params.id });
    if (!row) throw ApiError.notFound("Campaign not found");
    row.status = "Sent";
    row.sentCount = row.sentCount || 25;
    await row.save();
    res.json({ id: row.pub_id, status: row.status, sentCount: row.sentCount, delivery: "static" });
  }),
);

const quoteBody = z.object({
  companyName: z.string().trim().min(2),
  contactName: z.string().trim().min(2),
  email: z.string().trim().email(),
  phone: z.string().trim().max(25).optional(),
  quantity: z.number().int().positive(),
  budget: z.string().trim().max(80).optional(),
  products: z.string().trim().max(500).optional(),
  quoteValue: z.number().nonnegative(),
  note: z.string().trim().max(1000).optional(),
  recipients: z.array(z.object({ name: z.string(), city: z.string(), pin: z.string() })).max(50).optional(),
});
crmStaticRouter.get(
  "/quotes",
  asyncHandler(async (_req, res) => {
    const items = await QuoteModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({ items: items.map((q) => ({ ...q, id: q.pub_id })) });
  }),
);
crmStaticRouter.post(
  "/quotes",
  validate({ body: quoteBody }),
  asyncHandler(async (req, res) => {
    const row = await QuoteModel.create(req.body);
    res.status(201).json({ id: row.pub_id, status: row.status });
  }),
);
crmStaticRouter.patch(
  "/quotes/:id",
  validate({ body: z.object({ status: z.enum(["Draft", "Sent", "Accepted"]) }) }),
  asyncHandler(async (req, res) => {
    const row = await QuoteModel.findOneAndUpdate({ pub_id: req.params.id }, { $set: { status: req.body.status } }, { new: true }).lean();
    if (!row) throw ApiError.notFound("Quote not found");
    res.json({ id: row.pub_id, status: row.status });
  }),
);

crmStaticRouter.get(
  "/production",
  asyncHandler(async (_req, res) => {
    const items = await ProductionModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({
      items: items.map((job) => ({
        id: job.pub_id,
        orderId: job.orderId,
        presentation: job.presentation,
        message: job.message,
        status: job.status,
      })),
    });
  }),
);
crmStaticRouter.patch(
  "/production/:id",
  validate({ body: z.object({ status: z.enum(["Queued", "In production", "Ready", "Packed"]) }) }),
  asyncHandler(async (req, res) => {
    const row = await ProductionModel.findOneAndUpdate(
      { pub_id: req.params.id },
      { $set: { status: req.body.status } },
      { new: true },
    ).lean();
    if (!row) throw ApiError.notFound("Job not found");
    res.json({ id: row.pub_id, status: row.status });
  }),
);

crmStaticRouter.get(
  "/approvals",
  asyncHandler(async (_req, res) => {
    const items = await ApprovalModel.find({}).sort({ createdAt: -1 }).lean();
    res.json({
      items: items.map((row) => ({
        id: row.pub_id,
        kind: row.kind,
        title: row.title,
        detail: row.detail,
        status: row.status,
      })),
    });
  }),
);
crmStaticRouter.post(
  "/approvals",
  validate({
    body: z.object({
      kind: z.enum(["price", "stock", "refund"]),
      title: z.string().trim().min(2).max(160),
      detail: z.string().trim().max(1000).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const row = await ApprovalModel.create(req.body);
    res.status(201).json({ id: row.pub_id, status: row.status });
  }),
);
crmStaticRouter.post(
  "/approvals/:id/decide",
  validate({ body: z.object({ status: z.enum(["Approved", "Rejected"]) }) }),
  asyncHandler(async (req, res) => {
    const row = await ApprovalModel.findOne({ pub_id: req.params.id });
    if (!row) throw ApiError.notFound("Approval not found");
    if (row.status !== "Pending") throw ApiError.conflict("This request is already decided.");
    row.status = req.body.status;
    await row.save();
    res.json({ id: row.pub_id, status: row.status });
  }),
);

crmStaticRouter.get("/insights", asyncHandler(async (_req, res) => res.json({ items: STATIC_INSIGHTS })));
crmStaticRouter.get("/couriers", asyncHandler(async (_req, res) => res.json({ items: STATIC_COURIERS, source: "static" })));
crmStaticRouter.get(
  "/shipping",
  asyncHandler(async (req, res) => {
    res.json(serviceability(String(req.query.pin || "")));
  }),
);

export const shippingPublicRouter = Router();
shippingPublicRouter.use(rateLimit({ bucket: "public-shipping", windowSeconds: 60, max: 60 }));
shippingPublicRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(serviceability(String(req.query.pin || "")));
  }),
);
