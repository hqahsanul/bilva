import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPublicUrl,
  FileModel,
  newId,
  presignPut,
  rateLimit,
  requireAuth,
  validate,
} from "../lib/index.js";

export const uploadsRouter = Router();

uploadsRouter.post(
  "/sign",
  requireAuth,
  rateLimit({ bucket: "upload-sign", windowSeconds: 60, max: 30, keyResolver: (req) => req.user?.sub ?? req.ip ?? "anon" }),
  validate({
    body: z.object({
      fileName: z.string().min(1),
      mimeType: z.string().min(1),
      size: z.number().int().min(1).max(50 * 1024 * 1024),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { fileName, mimeType, size } = req.body as { fileName: string; mimeType: string; size: number };
    const fileId = newId("fil");
    const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const key = `${req.user!.sub}/${fileId}/${safe}`;
    const uploadUrl = await presignPut({ key, contentType: mimeType });
    await FileModel.create({ pub_id: fileId,
      ownerUserId: req.authUserId!,
      key,
      name: fileName,
      mimeType,
      size,
      status: "pending",
    });
    res.json({ fileId, uploadUrl, expiresAt: new Date(Date.now() + 600_000).toISOString() });
  }),
);

uploadsRouter.post(
  "/:id/complete",
  requireAuth,
  asyncHandler(async (req, res) => {
    const file = await FileModel.findOneAndUpdate(
      { pub_id: req.params.id, ownerUserId: req.authUserId! },
      { $set: { status: "uploaded" } },
      { new: true },
    ).lean();
    if (!file) throw ApiError.notFound();
    res.json({
      id: file.pub_id,
      key: file.key,
      url: buildPublicUrl(file.key),
      name: file.name,
      mimeType: file.mimeType,
      size: file.size,
      status: file.status,
    });
  }),
);
