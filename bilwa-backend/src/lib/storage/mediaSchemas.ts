import { z } from "zod";
import { normalizeMediaForStorage } from "./mediaKey.js";

/** Accepts storage key or legacy URL; persists object key only. */
export const storedMediaInputSchema = z.union([z.literal(""), z.string().min(1)]).transform((v) => {
  const normalized = normalizeMediaForStorage(v);
  return normalized ?? v;
});

export const optionalStoredMediaInputSchema = storedMediaInputSchema.optional();
