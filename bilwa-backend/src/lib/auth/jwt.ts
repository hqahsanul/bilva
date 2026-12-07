import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";

export type AppRole = "brand" | "creator" | "shopper" | "staff" | "admin";

export interface AccessTokenPayload {
  sub: string;
  role: AppRole;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
}

export const signAccess = (payload: AccessTokenPayload) =>
  jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: env.JWT_ACCESS_TTL } satisfies SignOptions);

export const signRefresh = (payload: RefreshTokenPayload) =>
  jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_TTL } satisfies SignOptions);

export const verifyAccess = (token: string): AccessTokenPayload => {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (typeof decoded === "string") throw new Error("Invalid access token");
  return decoded as AccessTokenPayload;
};

export const verifyRefresh = (token: string): RefreshTokenPayload => {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (typeof decoded === "string") throw new Error("Invalid refresh token");
  return decoded as RefreshTokenPayload;
};
