import { Router } from "express";
import { z } from "zod";
import { asyncHandler, requireAuth, validate } from "../lib/index.js";
import { reverseGeocode, searchAddresses } from "../lib/geocoding/search.js";

export const geocodeRouter = Router();

const searchQuery = z.object({
  q: z.string().min(3).max(300),
  limit: z.coerce.number().int().min(1).max(10).optional(),
});

const reverseBody = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

geocodeRouter.get(
  "/search",
  requireAuth,
  validate({ query: searchQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof searchQuery>;
    const data = await searchAddresses(q.q, q.limit ?? 6);
    res.json({ data });
  }),
);

geocodeRouter.post(
  "/reverse",
  requireAuth,
  validate({ body: reverseBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof reverseBody>;
    const data = await reverseGeocode(body.lat, body.lng);
    res.json({ data });
  }),
);
