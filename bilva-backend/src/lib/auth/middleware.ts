import type { NextFunction, Request, Response } from "express";
import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import { resolveAuthUserId } from "../db/lookup.js";
import { verifyAccess, type AccessTokenPayload, type AppRole } from "./jwt.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: AccessTokenPayload;
    /** Mongo ObjectId for the authenticated user (JWT `sub` is `pub_id`). */
    authUserId?: Types.ObjectId;
    requestId?: string;
  }
}

export const requireAuth = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) throw ApiError.unauthorized();
    req.user = verifyAccess(header.substring(7));
    req.authUserId = await resolveAuthUserId(req.user.sub, req.user.role);
    next();
  } catch (err) {
    next(err instanceof ApiError ? err : ApiError.unauthorized());
  }
};

export const requireRole =
  (...roles: AppRole[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden(`Requires ${roles.join("/")} role`));
    next();
  };

export const optionalAuth = async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      req.user = verifyAccess(header.substring(7));
      req.authUserId = await resolveAuthUserId(req.user.sub);
    } catch {
      /* ignore — treat as anonymous */
    }
  }
  next();
};
