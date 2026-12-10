import type { Express, Router } from "express";
import { bilwaAuthRouter } from "./bilwa-auth.routes.js";
import { customerAuthRouter } from "./customer-auth.routes.js";
import { crmRouter } from "./crm.routes.js";
import {
  catalogFiltersCrmRouter,
  catalogFiltersPublicRouter,
} from "./catalog-filters.routes.js";
import {
  landingContentCrmRouter,
  landingContentPublicRouter,
  catalogProductsPublicRouter,
} from "./landing-content.routes.js";
import { mediaCrmRouter } from "./media.routes.js";
import { uploadsRouter } from "./uploads.routes.js";
import { notificationsRouter } from "./notifications.routes.js";
import { deliveryRouter } from "./delivery.routes.js";
import { accountCommerceRouter } from "./account-commerce.routes.js";
import { metalRatesPublicRouter } from "./metal-rates.routes.js";

/**
 * Landing + admin API prefix.
 * Matches bilwa-crm / landing-page `NEXT_PUBLIC_API_URL` (.../api/v1).
 *
 * Surface:
 * - Admin auth (OTP + MFA) + customer auth
 * - Full CRM admin panel (`/crm/*`)
 * - Landing CMS, media library, catalog filters
 * - Public landing content + catalog products
 */
const PREFIX = "/api/v1";

export const mountRoutes = (app: Express) => {
  const mount = (path: string, r: Router) => app.use(`${PREFIX}${path}`, r);

  mount("/auth/customer", customerAuthRouter);
  mount("/account", accountCommerceRouter);
  mount("/auth", bilwaAuthRouter);
  mount("/crm", crmRouter);
  mount("/crm/catalog-filters", catalogFiltersCrmRouter);
  mount("/crm/landing-content", landingContentCrmRouter);
  mount("/crm/media", mediaCrmRouter);
  mount("/catalog/filters", catalogFiltersPublicRouter);
  mount("/catalog/products", catalogProductsPublicRouter);
  mount("/catalog/metal-rates", metalRatesPublicRouter);
  mount("/landing/content", landingContentPublicRouter);
  mount("/uploads", uploadsRouter);
  mount("/notifications", notificationsRouter);
  mount("/delivery", deliveryRouter);
};
