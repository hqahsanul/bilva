import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { ApiError } from "../errors/index.js";
import { logger } from "../logger/index.js";

export const notFoundHandler: ErrorRequestHandler = (_err, req, res, _next) => {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: `No route for ${req.method} ${req.originalUrl}` },
  });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
        details: err.flatten(),
      },
    });
    return;
  }

  if (err instanceof ApiError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  if (err?.type === "entity.too.large" || err?.type === "entity.parse.failed") {
    res
      .status(err.type === "entity.too.large" ? 413 : 400)
      .json({ error: { code: "VALIDATION_ERROR", message: "Invalid or oversized request body" } });
    return;
  }
  if (err?.code === 11000) {
    res
      .status(409)
      .json({ error: { code: "CONFLICT", message: "Record already exists. Refresh and try again." } });
    return;
  }
  logger.error("unhandled error", {
    err: (err as Error).message,
    stack: (err as Error).stack,
    requestId: req.requestId,
    path: req.originalUrl,
  });

  res.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "Internal server error" },
  });
};
