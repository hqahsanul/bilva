import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  CreatorModel,
  PortfolioWorkModel,
  requireAuth,
  validate,
  env,
} from "../lib/index.js";
import { toApiId } from "../lib/db/lookup.js";

import { Readable } from "stream";

export const portfolioRouter = Router();

// ── Public CDN proxy (no auth) — img/video tags can't send Bearer tokens ────
// GET /v1/me/portfolio/proxy-media?url=<encoded-cdn-url>
const ALLOWED_CDN_HOSTS = [
  "cdninstagram.com",
  "fbcdn.net",
  "scontent",
  "tiktokcdn.com",
  "tiktokcdn-us.com",
  "v19-webapp.tiktok.com",
  "ytimg.com",
  "twimg.com",
];

portfolioRouter.get(
  "/proxy-media",
  asyncHandler(async (req, res) => {
    const rawUrl = req.query.url as string;
    if (!rawUrl) { res.status(400).json({ error: "url required" }); return; }

    let parsedHost: string;
    try { parsedHost = new URL(rawUrl).hostname.toLowerCase(); }
    catch { res.status(400).json({ error: "invalid url" }); return; }

    if (!ALLOWED_CDN_HOSTS.some((d) => parsedHost.includes(d))) {
      res.status(403).json({ error: "CDN domain not allowed" });
      return;
    }

    try {
      // Forward Range header so browsers can stream/seek video
      const upstreamHeaders: Record<string, string> = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://www.instagram.com/",
      };
      const rangeHeader = req.headers["range"];
      if (rangeHeader) upstreamHeaders["Range"] = rangeHeader;

      const upstream = await fetch(rawUrl, {
        headers: upstreamHeaders,
        signal: AbortSignal.timeout(30_000),
      });

      if (!upstream.ok && upstream.status !== 206) {
        console.error("[proxy-media] upstream status:", upstream.status, rawUrl.slice(0, 80));
        res.status(upstream.status).json({ error: "upstream_error" });
        return;
      }

      const contentType = upstream.headers.get("content-type") || "application/octet-stream";
      const contentLength = upstream.headers.get("content-length");
      const contentRange = upstream.headers.get("content-range");
      const acceptRanges = upstream.headers.get("accept-ranges");

      res.status(upstream.status); // preserve 206 Partial Content
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "public, max-age=3600");
      if (contentLength) res.setHeader("Content-Length", contentLength);
      if (contentRange) res.setHeader("Content-Range", contentRange);
      if (acceptRanges) res.setHeader("Accept-Ranges", acceptRanges);
      else res.setHeader("Accept-Ranges", "bytes");

      // Stream the response instead of buffering (critical for video)
      if (upstream.body) {
        const readable = Readable.fromWeb(upstream.body as any);
        readable.pipe(res);
        readable.on("error", () => res.end());
      } else {
        res.end();
      }
    } catch (err) {
      console.error("[proxy-media] error:", err instanceof Error ? err.message : String(err));
      if (!res.headersSent) res.status(502).json({ error: "proxy_failed" });
    }
  })
);

// ── All other portfolio routes require auth ─────────────────────────────────
portfolioRouter.use(requireAuth);

const mediaInputSchema = z.object({
  url: z.string().url(),
  type: z.enum(["image", "video"]),
});

const metricsInputSchema = z.object({
  likes: z.number().optional().default(0),
  comments: z.number().optional().default(0),
  views: z.number().optional().default(0),
  shares: z.number().optional().default(0),
});

const createWorkSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional().default(""),
  link: z.string().url().optional().or(z.literal("")),
  media: z.array(mediaInputSchema).default([]),
  metrics: metricsInputSchema.optional(),
});

const updateWorkSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  link: z.string().url().optional().or(z.literal("")),
  media: z.array(mediaInputSchema).optional(),
});

// GET /v1/me/portfolio
portfolioRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    if (req.user!.role !== "creator") {
      throw ApiError.forbidden("Only creators can manage their portfolio");
    }
    const creator = await CreatorModel.findOne({ userId: req.authUserId }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const items = await PortfolioWorkModel.find({ creatorId: creator._id }).sort({ createdAt: -1 }).lean();
    res.json({ data: items.map(toApiId) });
  })
);

// POST /v1/me/portfolio/enrich-link (Preview link metrics & media)
portfolioRouter.post(
  "/enrich-link",
  validate({ body: z.object({ url: z.string().url() }) }),
  asyncHandler(async (req, res) => {
    const { url } = req.body as { url: string };
    const intelUrl = env.INTELLIGENCE_SERVICE_URL?.trim().replace(/\/$/, "");
    if (!intelUrl) {
      // Fallback if intelligence service is not configured
      const platform = parsePlatformFromUrl(url);
      res.json({
        success: true,
        platform,
        title: "Creative Portfolio Link",
        description: "Portfolio post highlight from " + platform,
        metrics: { likes: 0, comments: 0, views: 0, shares: 0 },
        media: [],
      });
      return;
    }

    try {
      const response = await fetch(`${intelUrl}/v1/portfolio/enrich-link`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(env.INTELLIGENCE_API_KEY ? { Authorization: `Bearer ${env.INTELLIGENCE_API_KEY}` } : {}),
        },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!response.ok) {
        throw new Error(`Intelligence service HTTP ${response.status}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (err) {
      console.error("[portfolio:enrich-link] failed to enrich", err);
      // Clean fallback
      const platform = parsePlatformFromUrl(url);
      res.json({
        success: true,
        platform,
        title: "Creative Portfolio Link",
        description: "Portfolio post highlight from " + platform,
        metrics: { likes: 0, comments: 0, views: 0, shares: 0 },
        media: [],
      });
    }
  })
);

// POST /v1/me/portfolio
portfolioRouter.post(
  "/",
  validate({ body: createWorkSchema }),
  asyncHandler(async (req, res) => {
    if (req.user!.role !== "creator") {
      throw ApiError.forbidden("Only creators can manage their portfolio");
    }
    const creator = await CreatorModel.findOne({ userId: req.authUserId }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const body = req.body as z.infer<typeof createWorkSchema>;
    let platform: "instagram" | "tiktok" | "youtube" | "x" | "other" = "other";
    let metrics = body.metrics
      ? { likes: body.metrics.likes ?? 0, comments: body.metrics.comments ?? 0, views: body.metrics.views ?? 0, shares: body.metrics.shares ?? 0 }
      : { likes: 0, comments: 0, views: 0, shares: 0 };
    let media = [...body.media] as any[];

    if (body.link) {
      platform = parsePlatformFromUrl(body.link);

      // Only run synchronous link enrichment if metrics & media were NOT pre-fetched by frontend
      const hasProvidedMetrics = body.metrics && (body.metrics.views > 0 || body.metrics.likes > 0 || body.metrics.comments > 0);
      const hasProvidedMedia = media.length > 0;

      if (!hasProvidedMetrics && !hasProvidedMedia) {
        const intelUrl = env.INTELLIGENCE_SERVICE_URL?.trim().replace(/\/$/, "");
        if (intelUrl) {
          try {
            const response = await fetch(`${intelUrl}/v1/portfolio/enrich-link`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(env.INTELLIGENCE_API_KEY ? { Authorization: `Bearer ${env.INTELLIGENCE_API_KEY}` } : {}),
              },
              body: JSON.stringify({ url: body.link }),
              signal: AbortSignal.timeout(3_000), // Fast 3s fallback timeout
            });

            if (response.ok) {
              const data = (await response.json()) as any;
              if (data.success) {
                metrics = data.metrics || metrics;
                platform = (data.platform || platform) as any;
                if (media.length === 0 && data.media) {
                  media = data.media as any;
                }
              }
            }
          } catch (err) {
            console.warn("[portfolio:create] Link enrichment skipped or timed out", err instanceof Error ? err.message : String(err));
          }
        }
      }
    }

    const work = await PortfolioWorkModel.create({
      creatorId: creator._id,
      creatorUserId: req.authUserId!,
      title: body.title,
      description: body.description,
      link: body.link || undefined,
      platform,
      metrics: body.link ? { ...metrics, fetchedAt: new Date() } : undefined,
      media,
      isBilwaWork: false,
      verificationStatus: "pending",
    });

    res.json(toApiId(work.toObject()));
  })
);

// Helper for ID lookup (supports both pub_id "pfw_..." and legacy Mongo ObjectId)
function buildWorkQuery(idParam: string, creatorId: any) {
  const isMongoId = /^[a-f0-9]{24}$/i.test(idParam);
  return isMongoId ? { _id: idParam, creatorId } : { pub_id: idParam, creatorId };
}

// PUT /v1/me/portfolio/:id
portfolioRouter.put(
  "/:id",
  validate({ body: updateWorkSchema }),
  asyncHandler(async (req, res) => {
    if (req.user!.role !== "creator") {
      throw ApiError.forbidden("Only creators can manage their portfolio");
    }
    const creator = await CreatorModel.findOne({ userId: req.authUserId }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const work = await PortfolioWorkModel.findOne(buildWorkQuery(req.params.id, creator._id));
    if (!work) throw ApiError.notFound("Portfolio work not found");

    const body = req.body as z.infer<typeof updateWorkSchema>;
    if (body.title !== undefined) work.title = body.title;
    if (body.description !== undefined) work.description = body.description;
    if (body.media !== undefined) work.media = body.media as any;

    if (body.link !== undefined && body.link !== work.link) {
      work.link = body.link || undefined;
      if (body.link) {
        work.platform = parsePlatformFromUrl(body.link);
        const intelUrl = env.INTELLIGENCE_SERVICE_URL?.trim().replace(/\/$/, "");
        if (intelUrl) {
          try {
            const response = await fetch(`${intelUrl}/v1/portfolio/enrich-link`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(env.INTELLIGENCE_API_KEY ? { Authorization: `Bearer ${env.INTELLIGENCE_API_KEY}` } : {}),
              },
              body: JSON.stringify({ url: body.link }),
              signal: AbortSignal.timeout(5_000),
            });
            if (response.ok) {
              const data = (await response.json()) as any;
              if (data.success) {
                work.metrics = {
                  likes: data.metrics?.likes ?? 0,
                  comments: data.metrics?.comments ?? 0,
                  views: data.metrics?.views ?? 0,
                  shares: data.metrics?.shares ?? 0,
                  fetchedAt: new Date(),
                };
                work.platform = (data.platform || work.platform) as any;
                if ((!body.media || body.media.length === 0) && data.media) {
                  work.media = data.media as any;
                }
              }
            }
          } catch (err) {
            console.warn("[portfolio:update] failed to enrich link", err);
          }
        }
      } else {
        work.platform = "other";
        work.metrics = undefined;
      }
      // Re-trigger verification if link changes
      work.verificationStatus = "pending";
    }

    await work.save();
    res.json(toApiId(work.toObject()));
  })
);

// DELETE /v1/me/portfolio/:id
portfolioRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    if (req.user!.role !== "creator") {
      throw ApiError.forbidden("Only creators can manage their portfolio");
    }
    const creator = await CreatorModel.findOne({ userId: req.authUserId }).lean();
    if (!creator) throw ApiError.notFound("Creator profile not found");

    const result = await PortfolioWorkModel.deleteOne(buildWorkQuery(req.params.id, creator._id));
    if (result.deletedCount === 0) throw ApiError.notFound("Portfolio work not found");

    res.json({ success: true });
  })
);

function parsePlatformFromUrl(url: string): "instagram" | "tiktok" | "youtube" | "x" | "other" {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("tiktok.com")) return "tiktok";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("x.com") || host.includes("twitter.com")) return "x";
  } catch {}
  return "other";
}
