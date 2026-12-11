import client from "prom-client";
import type { Express, Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

export const metricsRegistry = new client.Registry();
metricsRegistry.setDefaultLabels({ service: env.SERVICE_NAME });
client.collectDefaultMetrics({ register: metricsRegistry });

export const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status"],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
  registers: [metricsRegistry],
});

export const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total HTTP requests",
  labelNames: ["method", "route", "status"],
  registers: [metricsRegistry],
});

export const queuePublished = new client.Counter({
  name: "queue_messages_published_total",
  help: "Messages published to queue",
  labelNames: ["topic"],
  registers: [metricsRegistry],
});

export const queueConsumed = new client.Counter({
  name: "queue_messages_consumed_total",
  help: "Messages consumed from queue",
  labelNames: ["topic", "result"],
  registers: [metricsRegistry],
});

export const wsConnections = new client.Gauge({
  name: "ws_connections",
  help: "Active WebSocket connections",
  registers: [metricsRegistry],
});

export const businessCounter = new client.Counter({
  name: "business_events_total",
  help: "Business-level events",
  labelNames: ["event"],
  registers: [metricsRegistry],
});

export const registerMetricsRoute = (app: Express) => {
  app.get("/metrics", async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader("Content-Type", metricsRegistry.contentType);
      res.end(await metricsRegistry.metrics());
    } catch (err) {
      next(err);
    }
  });
};
