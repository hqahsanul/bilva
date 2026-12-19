import type { Express, Router } from "express";
import { bilvaAuthRouter } from "./bilva-auth.routes.js";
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
import { offersPublicRouter } from "./offers.routes.js";
import { accountStaticRouter, crmStaticRouter, shippingPublicRouter } from "./static-commerce.routes.js";

/**
 * Landing + admin API prefix.
 * Matches bilva-crm / bilva-app `NEXT_PUBLIC_API_URL` (.../api/v1).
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
  mount("/account", accountStaticRouter);
  mount("/auth", bilvaAuthRouter);
  mount("/crm", crmRouter);
  mount("/crm", crmStaticRouter);
  mount("/crm/catalog-filters", catalogFiltersCrmRouter);
  mount("/crm/landing-content", landingContentCrmRouter);
  mount("/crm/media", mediaCrmRouter);
  mount("/catalog/filters", catalogFiltersPublicRouter);
  mount("/catalog/products", catalogProductsPublicRouter);
  mount("/catalog/metal-rates", metalRatesPublicRouter);
  mount("/catalog/offers", offersPublicRouter);
  mount("/catalog/shipping", shippingPublicRouter);
  mount("/landing/content", landingContentPublicRouter);
  mount("/uploads", uploadsRouter);
  mount("/notifications", notificationsRouter);
  mount("/delivery", deliveryRouter);
};
