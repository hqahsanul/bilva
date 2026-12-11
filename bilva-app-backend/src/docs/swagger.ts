import type { Express, Request, Response, NextFunction } from "express";
import swaggerUi from "swagger-ui-express";
import { bilvaOpenApiDocument } from "./openapi.js";

/** Relax helmet CSP just enough for Swagger UI assets. */
function swaggerCsp(_req: Request, res: Response, next: NextFunction) {
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self'",
    ].join("; "),
  );
  next();
}

export function registerSwagger(app: Express) {
  app.get("/api/docs.json", (_req, res) => {
    res.type("application/json").json(bilvaOpenApiDocument);
  });

  app.use(
    "/api/docs",
    swaggerCsp,
    swaggerUi.serve,
    swaggerUi.setup(bilvaOpenApiDocument, {
      customSiteTitle: "Bilva CRM API",
      customCss: ".swagger-ui .topbar { display: none }",
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        docExpansion: "list",
        filter: true,
        tryItOutEnabled: true,
      },
    }),
  );
}
