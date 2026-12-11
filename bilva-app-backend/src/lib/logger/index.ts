import winston from "winston";
import { env } from "../config/env.js";

const { combine, timestamp, errors, json, colorize, printf, splat } = winston.format;

const devFormat = printf(({ level, message, timestamp: ts, service, ...rest }) => {
  const meta = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
  return `${ts} [${service}] ${level}: ${String(message)}${meta}`;
});

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  defaultMeta: { service: env.SERVICE_NAME },
  format:
    env.NODE_ENV === "production"
      ? combine(timestamp(), errors({ stack: true }), splat(), json())
      : combine(timestamp(), errors({ stack: true }), splat(), colorize(), devFormat),
  transports: [new winston.transports.Console()],
});

export const childLogger = (bindings: Record<string, unknown>) =>
  logger.child(bindings);
