import { z } from "zod";
import { BilvaEnquiryModel, rateLimit, asyncHandler, validate, ApiError } from "./lib/index.js";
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
  app.post(
    "/api/v1/enquiries",
    rateLimit({ bucket: "public-enquiry", windowSeconds: 60, max: 5 }),
    express.json({ limit: "15mb" }),
    validate({
      body: z.object({
        companyName: z.string().trim().min(1).max(180),
        contactName: z.string().trim().min(2).max(120),
        email: z.string().trim().email().max(160),
        phone: z.string().trim().max(25),
        message: z.string().trim().min(3).max(5000),
        consent: z.literal(true),
        file: z
          .object({
            name: z
              .string()
              .max(200)
              .regex(/\.(pdf|png|jpe?g|zip)$/i),
            data: z.string().max(14000000),
          })
          .optional(),
      }),
    }),
    asyncHandler(async (req, res) => {
      const { file, ...fields } = req.body;
      const attachment = file ? Buffer.from(file.data, "base64") : undefined;
      if (attachment && (!attachment.length || attachment.length > 10 * 1024 * 1024))
        throw ApiError.badRequest("Invalid file size.");
      const enquiry = await BilvaEnquiryModel.create({
        ...fields,
        consentAt: new Date(),
        attachmentName: file?.name,
        attachment,
      });
      res.status(201).json({ reference: enquiry.pub_id });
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
      skip: (req) => req.path.startsWith("/health") || req.path === "/metrics" || req.path.startsWith("/api/docs"),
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
