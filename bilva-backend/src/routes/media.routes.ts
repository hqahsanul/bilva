import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPublicUrl,
  deleteObject,
  FileModel,
  headObject,
  newId,
  presignPut,
  rateLimit,
  requireAuth,
  requireRole,
  validate,
} from "../lib/index.js";
import { logger } from "../lib/logger/index.js";

/** CRM media library — images stored in object storage (MinIO / S3), browsed and reused from the CRM. */
export const mediaCrmRouter = Router();

mediaCrmRouter.use(requireAuth, requireRole("staff", "admin"));

// SVG is excluded: it can carry script and is served from a public bucket.
export const MEDIA_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "application/pdf",
] as const;
export const MEDIA_MAX_BYTES = 10 * 1024 * 1024;

const folderSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "Folder may contain letters, numbers and dashes")
  .default("general");

type MediaDoc = {
  pub_id: string;
  key: string;
  url?: string | null;
  name?: string | null;
  mimeType?: string | null;
  size?: number | null;
  folder?: string | null;
  alt?: string | null;
  status?: string | null;
  createdAt?: Date;
};

export function serializeMedia(doc: MediaDoc) {
  return {
    id: doc.pub_id,
    url: buildPublicUrl(doc.key),
    name: doc.name ?? "",
    mimeType: doc.mimeType ?? "",
    size: doc.size ?? 0,
    folder: doc.folder ?? "general",
    alt: doc.alt ?? "",
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
  };
}

const safeFileName = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "image";

mediaCrmRouter.get(
  "/",
  validate({
    query: z.object({
      folder: z.string().trim().toLowerCase().optional(),
      q: z.string().trim().max(80).optional(),
      page: z.coerce.number().int().min(1).default(1),
      perPage: z.coerce.number().int().min(1).max(100).default(40),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { folder, q, page, perPage } = req.query as unknown as {
      folder?: string;
      q?: string;
      page: number;
      perPage: number;
    };
    const filter: Record<string, unknown> = { library: true, status: "uploaded", deletedAt: null };
    if (folder) filter["folder"] = folder;
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter["$or"] = [{ name: rx }, { alt: rx }];
    }
    const [items, total, folders] = await Promise.all([
      FileModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * perPage)
        .limit(perPage)
        .lean(),
      FileModel.countDocuments(filter),
      FileModel.distinct("folder", { library: true, status: "uploaded", deletedAt: null }),
    ]);
    res.json({
      items: items.map((d) => serializeMedia(d as MediaDoc)),
      total,
      page,
      perPage,
      pages: Math.max(1, Math.ceil(total / perPage)),
      folders: (folders as string[]).filter(Boolean).sort(),
    });
  }),
);

mediaCrmRouter.post(
  "/sign",
  rateLimit({
    bucket: "crm-media-sign",
    windowSeconds: 60,
    max: 60,
    keyResolver: (req) => req.user?.sub ?? req.ip ?? "anon",
  }),
  validate({
    body: z.object({
      fileName: z.string().trim().min(1).max(200),
      mimeType: z.enum(MEDIA_IMAGE_TYPES, {
        errorMap: () => ({ message: "Only JPEG, PNG, WebP, GIF or AVIF images are allowed" }),
      }),
      size: z.number().int().min(1).max(MEDIA_MAX_BYTES, "Images must be 10 MB or smaller"),
      folder: folderSchema,
      alt: z.string().trim().max(200).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { fileName, mimeType, size, folder, alt } = req.body as {
      fileName: string;
      mimeType: string;
      size: number;
      folder: string;
      alt?: string;
    };
    if (mimeType === "application/pdf" && folder !== "certificates")
      throw ApiError.badRequest("PDF files are only accepted for certificates");
    const fileId = newId("fil");
    const key = `media/${folder}/${fileId}-${safeFileName(fileName)}`;
    const uploadUrl = await presignPut({ key, contentType: mimeType });
    await FileModel.create({
      pub_id: fileId,
      ownerUserId: req.authUserId!,
      key,
      name: fileName,
      mimeType,
      size,
      folder,
      alt: alt ?? "",
      library: true,
      status: "pending",
    });
    res.status(201).json({ id: fileId, uploadUrl, headers: { "Content-Type": mimeType } });
  }),
);

mediaCrmRouter.post(
  "/:id/complete",
  validate({ params: z.object({ id: z.string().min(1) }) }),
  asyncHandler(async (req, res) => {
    const file = await FileModel.findOne({ pub_id: req.params["id"], library: true, deletedAt: null });
    if (!file) throw ApiError.notFound("Upload not found");
    if (file.status !== "uploaded") {
      const stored = await headObject(file.key);
      if (!stored) throw ApiError.badRequest("The file was not uploaded. Try again.");
      if (stored.size > MEDIA_MAX_BYTES) {
        await deleteObject(file.key).catch(() => undefined);
        await FileModel.deleteOne({ _id: file._id });
        throw ApiError.badRequest("Images must be 10 MB or smaller");
      }
      file.status = "uploaded";
      file.size = stored.size;
      file.url = buildPublicUrl(file.key);
      await file.save();
    }
    res.json(serializeMedia(file.toObject() as MediaDoc));
  }),
);

mediaCrmRouter.patch(
  "/:id",
  validate({
    params: z.object({ id: z.string().min(1) }),
    body: z.object({
      alt: z.string().trim().max(200).optional(),
      name: z.string().trim().min(1).max(200).optional(),
      folder: folderSchema.optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const body = req.body as { alt?: string; name?: string; folder?: string };
    const file = await FileModel.findOneAndUpdate(
      { pub_id: req.params["id"], library: true, deletedAt: null },
      { $set: body },
      { new: true },
    ).lean();
    if (!file) throw ApiError.notFound("Image not found");
    res.json(serializeMedia(file as MediaDoc));
  }),
);

mediaCrmRouter.delete(
  "/:id",
  validate({ params: z.object({ id: z.string().min(1) }) }),
  asyncHandler(async (req, res) => {
    const file = await FileModel.findOneAndUpdate(
      { pub_id: req.params["id"], library: true, deletedAt: null },
      { $set: { deletedAt: new Date() } },
      { new: true },
    ).lean();
    if (!file) throw ApiError.notFound("Image not found");
    await deleteObject(file.key).catch((err: Error) =>
      logger.warn("media delete: object removal failed", { key: file.key, err: err.message }),
    );
    res.status(204).end();
  }),
);
