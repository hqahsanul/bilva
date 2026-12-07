import { Router } from "express";
import crypto from "crypto";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  paginationQuerySchema,
  requireAuth,
  validate,
  ApiKeyModel,
} from "../lib/index.js";

export const apiKeysRouter = Router();
apiKeysRouter.use(requireAuth);

const createBody = z.object({
  label: z.string().min(1).max(120),
  scopes: z.array(z.string().max(80)).max(20).optional().default([]),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

const listQuery = paginationQuerySchema;

/** Create a new API key – the raw key is returned ONCE. */
apiKeysRouter.post(
  "/",
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const { label, scopes, expiresInDays } = req.body as z.infer<typeof createBody>;
    const userId = req.authUserId!;

    const rawKey = `ib_live_${crypto.randomBytes(24).toString("hex")}`;
    const keyHash = crypto.createHmac("sha256", "bilwa-api-keys").update(rawKey).digest("hex");

    const doc = await ApiKeyModel.create({
      userId,
      label,
      keyHash,
      keyPrefix: rawKey.slice(0, 14),
      scopes,
      expiresAt: expiresInDays ? new Date(Date.now() + expiresInDays * 86400000) : undefined,
    });

    res.status(201).json({
      id: doc.pub_id,
      label: doc.label,
      keyPrefix: doc.keyPrefix,
      /** Full key – only shown here, never stored or returned again. */
      key: rawKey,
      scopes: doc.scopes,
      expiresAt: doc.expiresAt,
      createdAt: (doc as any).createdAt,
    });
  }),
);

/** List API keys for the authenticated user. */
apiKeysRouter.get(
  "/",
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { page, pageSize } = req.query as unknown as z.infer<typeof listQuery>;
    const userId = req.authUserId!;

    const filter = { userId, revokedAt: { $exists: false } };
    const [rows, total] = await Promise.all([
      ApiKeyModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      ApiKeyModel.countDocuments(filter),
    ]);

    res.json({
      data: rows.map((r) => ({
        id: r.pub_id,
        label: r.label,
        keyPrefix: r.keyPrefix,
        scopes: r.scopes,
        lastUsedAt: r.lastUsedAt,
        expiresAt: r.expiresAt,
        createdAt: (r as any).createdAt,
      })),
      meta: buildPaginationMeta(total, page, pageSize),
    });
  }),
);

/** Revoke (delete) an API key. */
apiKeysRouter.delete(
  "/:keyId",
  asyncHandler(async (req, res) => {
    const userId = req.authUserId!;
    const doc = await ApiKeyModel.findOneAndUpdate(
      { pub_id: req.params.keyId, userId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
      { new: true },
    );
    if (!doc) throw ApiError.notFound("API key not found");
    res.json({ success: true });
  }),
);
