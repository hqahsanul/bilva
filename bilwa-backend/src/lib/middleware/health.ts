import type { Express, Request, Response } from "express";
import { mongoHealth } from "../db/mongo.js";
import { redisHealth } from "../cache/redis.js";
import { rabbitHealth } from "../queue/rabbitmq.js";

export const registerHealthRoutes = (app: Express) => {
  app.get("/health/live", (_req: Request, res: Response) => {
    res.json({ status: "ok", uptimeSeconds: Math.round(process.uptime()) });
  });

  app.get("/health/ready", async (_req: Request, res: Response) => {
    const [mongo, redis] = await Promise.all([mongoHealth(), redisHealth()]);
    const rabbit = rabbitHealth();
    const ok = mongo && redis && rabbit;
    res.status(ok ? 200 : 503).json({
      status: ok ? "ok" : "degraded",
      checks: { mongo, redis, rabbit },
    });
  });
};
