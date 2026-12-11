import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";
import {
  env,
  errorHandler,
  metricsMiddleware,
  registerHealthRoutes,
  registerMetricsRoute,
  requestIdMiddleware,
} from "./lib/index.js";
import { mountRoutes } from "./routes/index.js";
import { registerSwagger } from "./docs/swagger.js";

export const buildApp = (): Express => {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()), credentials: true }));
  app.use(
    compression({
      threshold: 1024,
      filter: (req, res) => {
        if (res.getHeader("Content-Encoding")) return false;
        return compression.filter(req, res);
      },
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(requestIdMiddleware);
  app.use(metricsMiddleware);
  app.use(
    morgan("combined", {
      stream: {
        write: (msg) => process.stdout.write(msg),
      },
      skip: (req) =>
        req.path.startsWith("/health") ||
        req.path === "/metrics" ||
        req.path.startsWith("/api/docs"),
    }),
  );

  registerHealthRoutes(app);
  registerMetricsRoute(app);
  registerSwagger(app);
  mountRoutes(app);

  app.use((req, res) =>
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: `No route for ${req.method} ${req.originalUrl}`,
      },
    }),
  );
  app.use(errorHandler);

  return app;
};
