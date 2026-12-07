import { Router } from "express";
import { asyncHandler, logger, publish, Topics } from "../lib/index.js";
import { runPlatformJobsTick } from "../lib/jobs/platform-jobs.js";

export const internalRouter = Router();

// Alertmanager webhook target. We just persist as audit events for now.
const handle = (severity: "info" | "warning" | "critical") =>
  asyncHandler(async (req, res) => {
    const body = req.body as {
      alerts?: { labels?: Record<string, string>; annotations?: Record<string, string>; status?: string }[];
    };
    const alerts = body.alerts ?? [];
    logger.warn("alert received", { severity, count: alerts.length });
    await Promise.all(
      alerts.map((a) =>
        publish(Topics.AuditEvent, {
          action: `alert.${severity}`,
          targetType: "alert",
          targetId: a.labels?.alertname ?? "unknown",
          meta: { ...a.labels, ...a.annotations, status: a.status },
        }),
      ),
    );
    res.status(204).end();
  });

internalRouter.post("/alerts", handle("warning"));
internalRouter.post("/alerts/critical", handle("critical"));

internalRouter.post(
  "/jobs/tick",
  asyncHandler(async (_req, res) => {
    const result = await runPlatformJobsTick();
    res.json(result);
  }),
);
