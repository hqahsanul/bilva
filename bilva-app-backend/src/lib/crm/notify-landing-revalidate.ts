import { bustPublicCache } from "../cache/public-cache.js";
import { env } from "../config/env.js";
import { logger } from "../logger/index.js";

/** Fire-and-forget Next.js on-demand revalidation after CMS writes. */
export function notifyLandingRevalidate(pageKey?: string) {
  void bustPublicCache("landing:");
  void bustPublicCache("catalog:");
  void bustPublicCache("filters:");
  void bustPublicCache("rates:");

  const url = env.LANDING_REVALIDATE_URL;
  if (!url) return;

  const tags = ["landing-content", "catalog-products", "metal-rates"];
  if (pageKey) tags.push(`landing-content:${pageKey}`);

  void fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(env.LANDING_REVALIDATE_SECRET
        ? { "x-revalidate-secret": env.LANDING_REVALIDATE_SECRET }
        : {}),
    },
    body: JSON.stringify({
      secret: env.LANDING_REVALIDATE_SECRET,
      tags,
      pageKey: pageKey ?? null,
    }),
  }).catch((err) => {
    logger.warn("landing revalidate notify failed", {
      err: err instanceof Error ? err.message : String(err),
      url,
    });
  });
}
