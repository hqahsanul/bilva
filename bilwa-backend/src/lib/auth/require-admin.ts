import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { ApiError } from "../errors/index.js";

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.role === "admin") return next();
  if (env.ADMIN_USER_IDS.length && env.ADMIN_USER_IDS.includes(req.user.sub)) {
    return next();
  }
  return next(ApiError.forbidden("Admin access required"));
};
