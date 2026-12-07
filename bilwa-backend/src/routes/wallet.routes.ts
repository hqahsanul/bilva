import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  businessCounter,
  CampaignModel,
  ClipCampaignModel,
  ClipSubmissionModel,
  env,
  newId,
  paginationQuerySchema,
  requireAuth,
  requireRole,
  TransactionModel,
  UserModel,
  validate,
  WalletModel,
  WithdrawalMethodModel,
  WithdrawalModel,
} from "../lib/index.js";
import { notifyUser } from "../lib/email/notifyUser.js";
import { toInrPaise } from "../lib/fx/currencybeacon.js";
import {
  createRazorpayOrder,
  isRazorpayLive,
  verifyRazorpaySignature,
} from "../lib/psp/razorpay.js";
import { settleWalletTopupByReference } from "../lib/wallet/settle-topup.js";

export const walletRouter = Router();

const settleMaturedPending = async (userId: Types.ObjectId): Promise<void> => {
  const wallet = await WalletModel.findOne({ userId });
  if (!wallet) return;

  const now = new Date();
  const matured = await TransactionModel.find({
    userId,
    status: "pending",
    holdUntil: { $ne: null, $lte: now },
    type: "deposit",
  });
  if (!matured.length) return;

  const sum = matured.reduce((acc, t) => acc + (t.amountUSD ?? 0), 0);
  if (sum <= 0) return;

  await TransactionModel.updateMany({ _id: { $in: matured.map((t) => t._id) } }, { $set: { status: "settled" } });

  wallet.pendingUSD = Math.max(0, (wallet.pendingUSD ?? 0) - sum);
  wallet.payoutAvailableUSD = (wallet.payoutAvailableUSD ?? 0) + sum;
  await wallet.save();
};

walletRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    await settleMaturedPending(req.authUserId!);
    const wallet = await WalletModel.findOneAndUpdate(
      { userId: req.authUserId! },
      { $setOnInsert: { userId: req.authUserId! } },
      { new: true, upsert: true },
    ).lean();
    res.json(wallet);
  }),
);

const topupBodySchema = z.object({
  amountUSD: z.number().positive().max(500_000),
  currency: z.literal("USD").default("USD"),
});

walletRouter.post(
  "/topup",
  requireAuth,
  requireRole("brand", "creator"),
  validate({ body: topupBodySchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof topupBodySchema>;
    const amountUSD = Math.round(body.amountUSD * 100) / 100;
    if (amountUSD < 50) throw ApiError.badRequest("Minimum top-up is $50");

    const orderId = newId("topup");
    const user = await UserModel.findById(req.authUserId!).lean();
    if (!user) throw ApiError.notFound("User not found");

    const wallet = await WalletModel.findOneAndUpdate(
      { userId: req.authUserId! },
      { $setOnInsert: { userId: req.authUserId! } },
      { new: true, upsert: true },
    );

    // Demo path when Razorpay keys are missing — credit immediately for local/dev.
    if (!isRazorpayLive()) {
      await TransactionModel.create({
        userId: req.authUserId!,
        walletId: wallet!._id,
        type: "topup",
        amountUSD,
        status: "settled",
        description: "Wallet top-up (demo — Razorpay not configured).",
        referenceId: orderId,
      });
      await WalletModel.findByIdAndUpdate(wallet!._id, { $inc: { balanceUSD: amountUSD } });
      res.status(201).json({ mode: "demo", orderId, credited: true });
      return;
    }

    const fx = await toInrPaise("USD", amountUSD);
    const rzpOrder = await createRazorpayOrder({
      amountCents: fx.paise,
      currency: "INR",
      receiptId: orderId.slice(0, 40),
      notes: {
        kind: "wallet_topup",
        topupId: orderId,
        userId: String(req.authUserId!),
        amountUSD: String(amountUSD),
        fxRate: String(fx.rate),
        fxSource: fx.source,
        amountINR: String(fx.inr),
      },
    });

    await TransactionModel.create({
      userId: req.authUserId!,
      walletId: wallet!._id,
      type: "topup",
      amountUSD,
      status: "pending",
      description: `Wallet top-up via Razorpay (≈₹${fx.inr.toFixed(2)} · ${fx.source}).`,
      referenceId: orderId,
    });

    res.status(201).json({
      mode: "razorpay",
      orderId,
      razorpayOrderId: rzpOrder.orderId,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: env.RAZORPAY_KEY_ID,
      amountINR: fx.inr,
      fxRate: fx.rate,
      fxSource: fx.source,
    });
  }),
);

const topupConfirmSchema = z.object({
  orderId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

walletRouter.post(
  "/topup/confirm",
  requireAuth,
  requireRole("brand", "creator"),
  validate({ body: topupConfirmSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof topupConfirmSchema>;
    const ok = verifyRazorpaySignature(body.razorpayOrderId, body.razorpayPaymentId, body.razorpaySignature);
    if (!ok) throw ApiError.badRequest("Invalid Razorpay payment signature");

    const pending = await TransactionModel.findOne({
      referenceId: body.orderId,
      userId: req.authUserId!,
      type: "topup",
    });
    if (!pending) throw ApiError.notFound("Top-up not found");
    if (pending.status === "settled") {
      res.json({ ok: true, alreadySettled: true, amountUSD: pending.amountUSD });
      return;
    }

    const settled = await settleWalletTopupByReference(body.orderId);
    if (!settled) throw ApiError.notFound("Top-up not found");
    res.json({ ok: true, amountUSD: settled.amountUSD });
  }),
);

walletRouter.get(
  "/transactions",
  requireAuth,
  validate({
    query: paginationQuerySchema.extend({
      type: z
        .enum([
          "topup",
          "deposit",
          "campaign-spend",
          "event-ticket",
          "payout",
          "refund",
          "fee",
          "clip-campaign-spend",
          "clip-payout",
        ])
        .optional(),
      from: z.string().datetime().optional(),
      to: z.string().datetime().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      page: number;
      pageSize: number;
      type?: string;
      from?: string;
      to?: string;
    };
    const filter: Record<string, unknown> = { userId: req.authUserId! };
    if (q.type) filter.type = q.type;
    if (q.from || q.to) filter.createdAt = { ...(q.from ? { $gte: new Date(q.from) } : {}), ...(q.to ? { $lte: new Date(q.to) } : {}) };
    const [rows, total] = await Promise.all([
      TransactionModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      TransactionModel.countDocuments(filter),
    ]);

    const campaignOids = new Set<string>();
    const clipSubmissionOids = new Set<string>();
    for (const t of rows) {
      const cid = t.campaignId ? String(t.campaignId) : "";
      if (cid && Types.ObjectId.isValid(cid)) campaignOids.add(cid);
      const ref = typeof t.referenceId === "string" ? t.referenceId : "";
      const m = /^clip-payout:([a-f0-9]{24})$/i.exec(ref);
      if (m?.[1]) clipSubmissionOids.add(m[1]);
    }

    const oidList = [...campaignOids].map((id) => new Types.ObjectId(id));
    const [campaigns, clipCampaigns, clipSubs] = await Promise.all([
      oidList.length
        ? CampaignModel.find({ _id: { $in: oidList } })
            .select("pub_id name")
            .lean()
        : Promise.resolve([]),
      // Clip payouts store ClipCampaign ids on campaignId — resolve from both collections.
      oidList.length
        ? ClipCampaignModel.find({ _id: { $in: oidList } })
            .select("pub_id title")
            .lean()
        : Promise.resolve([]),
      clipSubmissionOids.size
        ? ClipSubmissionModel.find({ _id: { $in: [...clipSubmissionOids] } })
            .select("pub_id")
            .lean()
        : Promise.resolve([]),
    ]);
    const campaignById = new Map(campaigns.map((c) => [String(c._id), c]));
    const clipCampaignById = new Map(clipCampaigns.map((c) => [String(c._id), c]));
    const clipSubById = new Map(clipSubs.map((s) => [String(s._id), s]));

    const data = rows.map((t) => {
      const cid = t.campaignId ? String(t.campaignId) : "";
      const clipCamp = cid ? clipCampaignById.get(cid) : undefined;
      const camp = cid ? campaignById.get(cid) : undefined;
      const campaignPubId = clipCamp?.pub_id ?? camp?.pub_id ?? undefined;
      const campaignTitle = clipCamp?.title ?? camp?.name ?? undefined;

      let referenceId = t.referenceId ?? undefined;
      if (typeof referenceId === "string") {
        const payoutM = /^clip-payout:([a-f0-9]{24})$/i.exec(referenceId);
        if (payoutM?.[1]) {
          const subPub = clipSubById.get(payoutM[1])?.pub_id;
          if (subPub) referenceId = `clip-payout:${subPub}`;
        }
        const spendM = /^clip-spend:([a-f0-9]{24})$/i.exec(referenceId);
        if (spendM?.[1] && campaignPubId) {
          referenceId = `clip-spend:${campaignPubId}`;
        }
      }

      let description = typeof t.description === "string" ? t.description : "";
      if (campaignTitle) {
        if (t.type === "clip-payout") {
          description = description.includes(campaignTitle)
            ? description
            : `Clip campaign earnings — ${campaignTitle}`;
        } else if (t.type === "clip-campaign-spend") {
          description = description.includes(campaignTitle)
            ? description
            : `Clip campaign budget reserved — ${campaignTitle}`;
        } else if (
          !description ||
          description === "Campaign spend" ||
          description.startsWith("Campaign ")
        ) {
          description = campaignTitle;
        }
      } else if (t.type === "clip-campaign-spend" && !description) {
        description = "Clip campaign budget reserved";
      }

      const { _id, campaignId: _c, ...rest } = t;
      return {
        ...rest,
        id: t.pub_id ?? String(_id),
        _id: t.pub_id ?? String(_id),
        pub_id: t.pub_id,
        // Never expose raw Mongo ObjectIds in the API response.
        campaignId: campaignPubId,
        campaignTitle,
        referenceId,
        description,
      };
    });

    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

// ---------- Withdrawal methods ----------
const bankSchema = z.object({
  type: z.literal("bank"),
  bankName: z.string(),
  accountHolderName: z.string(),
  accountNumber: z.string(),
  routingNumber: z.string().optional(),
  country: z.string(),
  currency: z.string().default("USD"),
});

const paypalSchema = z.object({
  type: z.literal("paypal"),
  email: z.string().email(),
});

const methodSchema = z.discriminatedUnion("type", [bankSchema, paypalSchema]);

walletRouter.get(
  "/withdrawal-methods",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await WithdrawalMethodModel.find({ userId: req.authUserId! })
      .sort({ primary: -1, createdAt: -1 })
      .lean();
    res.json({ data });
  }),
);

walletRouter.post(
  "/withdrawal-methods",
  requireAuth,
  validate({ body: methodSchema }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof methodSchema>;
    const exists = await WithdrawalMethodModel.exists({ userId: req.authUserId! });
    let doc;
    if (body.type === "bank") {
      const last4 = body.accountNumber.slice(-4);
      doc = await WithdrawalMethodModel.create({
        userId: req.authUserId!,
        type: "bank",
        primary: !exists,
        label: `${body.bankName} ••${last4}`,
        bank: {
          bankName: body.bankName,
          accountHolderName: body.accountHolderName,
          last4,
          country: body.country,
          currency: body.currency,
        },
      });
    } else {
      doc = await WithdrawalMethodModel.create({
        userId: req.authUserId!,
        type: "paypal",
        primary: !exists,
        label: `PayPal — ${body.email}`,
        paypal: { email: body.email },
      });
    }
    res.status(201).json(doc);
  }),
);

walletRouter.post(
  "/withdrawal-methods/:id/primary",
  requireAuth,
  asyncHandler(async (req, res) => {
    const method = await WithdrawalMethodModel.findOne({ pub_id: req.params.id, userId: req.authUserId! });
    if (!method) throw ApiError.notFound();
    await WithdrawalMethodModel.updateMany({ userId: req.authUserId! }, { $set: { primary: false } });
    method.primary = true;
    await method.save();
    res.json(method);
  }),
);

walletRouter.delete(
  "/withdrawal-methods/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    await WithdrawalMethodModel.deleteOne({ pub_id: req.params.id, userId: req.authUserId! });
    res.status(204).end();
  }),
);

// ---------- Withdrawals ----------
walletRouter.post(
  "/withdrawals",
  requireAuth,
  validate({
    body: z.object({
      amountUSD: z.number().positive(),
      methodId: z.string(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { amountUSD, methodId } = req.body as { amountUSD: number; methodId: string };
    const wallet = await WalletModel.findOne({ userId: req.authUserId! });
    if (!wallet) throw ApiError.notFound("Wallet not found");
    const method = await WithdrawalMethodModel.findOne({ _id: methodId, userId: req.authUserId! });
    if (!method) throw ApiError.notFound("Withdrawal method not found");

    const fee = Math.max(2, Math.round(amountUSD * 0.015 * 100) / 100);
    const net = amountUSD - fee;
    const isBrand = req.user!.role === "brand";
    const available = isBrand ? (wallet.balanceUSD ?? 0) : (wallet.payoutAvailableUSD ?? 0);
    if (amountUSD > available) throw ApiError.businessRule("Insufficient available balance");

    const withdrawal = await WithdrawalModel.create({
      userId: req.authUserId!,
      methodId,
      amountUSD,
      feeUSD: fee,
      netUSD: net,
      status: "requested",
    });

    if (isBrand) {
      wallet.balanceUSD = (wallet.balanceUSD ?? 0) - amountUSD;
    } else {
      wallet.payoutAvailableUSD = (wallet.payoutAvailableUSD ?? 0) - amountUSD;
      wallet.balanceUSD = (wallet.balanceUSD ?? 0) - amountUSD;
    }
    await wallet.save();

    await TransactionModel.create({
      userId: req.authUserId!,
      walletId: wallet._id,
      type: "payout",
      amountUSD: -amountUSD,
      status: "pending",
      description: `Withdrawal to ${method.label} · fee ${fee} USD · net ${net} USD`,
      referenceId: withdrawal._id,
    });

    businessCounter.labels("wallet.withdrawal.requested").inc();
    await notifyUser({
      userId: req.authUserId!,
      type: "wallet_withdrawal",
      title: "Withdrawal requested",
      body: `$${amountUSD.toFixed(2)} withdrawal to ${method.label} is processing (net $${net.toFixed(2)} after fees).`,
      link: "/brand/wallet",
      meta: { withdrawalId: withdrawal._id, amountUSD, netUSD: net },
    });
    res.status(201).json(withdrawal);
  }),
);

walletRouter.get(
  "/withdrawals",
  requireAuth,
  validate({ query: paginationQuerySchema }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { page: number; pageSize: number };
    const [data, total] = await Promise.all([
      WithdrawalModel.find({ userId: req.authUserId! })
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      WithdrawalModel.countDocuments({ userId: req.authUserId! }),
    ]);
    res.json({ data, meta: buildPaginationMeta(q.page, q.pageSize, total) });
  }),
);

walletRouter.get(
  "/withdrawals/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const withdrawal = await WithdrawalModel.findOne({ pub_id: req.params.id, userId: req.authUserId! }).lean();
    if (!withdrawal) throw ApiError.notFound();
    const method = await WithdrawalMethodModel.findOne({ _id: withdrawal.methodId, userId: req.authUserId! }).lean();
    res.json({ ...withdrawal, methodLabel: method?.label ?? "Withdrawal method" });
  }),
);
