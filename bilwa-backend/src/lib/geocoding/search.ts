import { env } from "../config/env.js";

export type GeocodeSuggestion = {
  id: string;
  label: string;
  address: string;
  city: string;
  state: string;
  country: string;
  lat: number;
  lng: number;
  source: "google" | "mapbox" | "fallback";
};

type GoogleGeocodeResponse = {
  status: string;
  results?: Array<{
    formatted_address: string;
    geometry: { location: { lat: number; lng: number } };
    address_components: Array<{ long_name: string; short_name: string; types: string[] }>;
  }>;
};

type MapboxFeature = {
  id: string;
  place_name: string;
  center: [number, number];
  context?: Array<{ id: string; text: string; short_code?: string }>;
  text?: string;
  address?: string;
};

type GoogleResult = NonNullable<GoogleGeocodeResponse["results"]>[number];

const ISO_FROM_COMPONENT = (components: GoogleResult["address_components"]) => {
  let city = "";
  let state = "";
  let country = "";
  for (const c of components) {
    if (c.types.includes("locality")) city = c.long_name;
    if (!city && c.types.includes("postal_town")) city = c.long_name;
    if (!city && c.types.includes("administrative_area_level_2")) city = c.long_name;
    if (c.types.includes("administrative_area_level_1")) state = c.long_name;
    if (c.types.includes("country")) country = c.short_name.toUpperCase();
  }
  return { city, state, country };
};

async function searchGoogle(query: string, limit: number): Promise<GeocodeSuggestion[]> {
  const key = env.GOOGLE_MAPS_GEOCODING_API_KEY?.trim();
  if (!key) return [];

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", query);
  url.searchParams.set("key", key);

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];
  const data = (await res.json()) as GoogleGeocodeResponse;
  if (data.status !== "OK" || !data.results?.length) return [];

  return data.results.slice(0, limit).map((r, i) => {
    const parts = ISO_FROM_COMPONENT(r.address_components);
    return {
      id: `google-${i}-${r.geometry.location.lat}-${r.geometry.location.lng}`,
      label: r.formatted_address,
      address: r.formatted_address,
      city: parts.city,
      state: parts.state,
      country: parts.country || "US",
      lat: r.geometry.location.lat,
      lng: r.geometry.location.lng,
      source: "google" as const,
    };
  });
}

async function searchMapbox(query: string, limit: number): Promise<GeocodeSuggestion[]> {
  const token = env.MAPBOX_ACCESS_TOKEN?.trim();
  if (!token) return [];

  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`,
  );
  url.searchParams.set("access_token", token);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("types", "address,poi,place,locality,neighborhood");

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return [];
  const data = (await res.json()) as { features?: MapboxFeature[] };
  if (!data.features?.length) return [];

  return data.features.slice(0, limit).map((f) => {
    const ctx = f.context ?? [];
    const countryCtx = ctx.find((c) => c.id.startsWith("country"));
    const regionCtx = ctx.find((c) => c.id.startsWith("region"));
    const placeCtx = ctx.find((c) => c.id.startsWith("place"));
    const country = (countryCtx?.short_code ?? "us").toUpperCase().slice(0, 2);
    const city = placeCtx?.text ?? f.text ?? "";
    const state = regionCtx?.text ?? "";
    const street = f.address ? `${f.address} ${f.text ?? ""}`.trim() : f.place_name.split(",")[0] ?? f.place_name;

    return {
      id: f.id,
      label: f.place_name,
      address: street,
      city,
      state,
      country: country.length === 2 ? country : country.slice(0, 2),
      lat: f.center[1],
      lng: f.center[0],
      source: "mapbox" as const,
    };
  });
}

export async function searchAddresses(query: string, limit = 6): Promise<GeocodeSuggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const google = await searchGoogle(q, limit);
  if (google.length) return google;

  const mapbox = await searchMapbox(q, limit);
  return mapbox;
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeSuggestion | null> {
  const key = env.GOOGLE_MAPS_GEOCODING_API_KEY?.trim();
  if (key) {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("latlng", `${lat},${lng}`);
    url.searchParams.set("key", key);
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const data = (await res.json()) as GoogleGeocodeResponse;
      const hit = data.results?.[0];
      if (hit) {
        const parts = ISO_FROM_COMPONENT(hit.address_components);
        return {
          id: `rev-google-${lat}-${lng}`,
          label: hit.formatted_address,
          address: hit.formatted_address,
          city: parts.city,
          state: parts.state,
          country: parts.country || "US",
          lat,
          lng,
          source: "google",
        };
      }
    }
  }

  const token = env.MAPBOX_ACCESS_TOKEN?.trim();
  if (token) {
    const url = new URL(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json`,
    );
    url.searchParams.set("access_token", token);
    url.searchParams.set("limit", "1");
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const data = (await res.json()) as { features?: MapboxFeature[] };
      const f = data.features?.[0];
      if (f) {
        const ctx = f.context ?? [];
        const countryCtx = ctx.find((c) => c.id.startsWith("country"));
        const regionCtx = ctx.find((c) => c.id.startsWith("region"));
        const placeCtx = ctx.find((c) => c.id.startsWith("place"));
        const country = (countryCtx?.short_code ?? "us").toUpperCase().slice(0, 2);
        return {
          id: f.id,
          label: f.place_name,
          address: f.place_name.split(",")[0] ?? f.place_name,
          city: placeCtx?.text ?? "",
          state: regionCtx?.text ?? "",
          country: country.length === 2 ? country : "US",
          lat: f.center[1],
          lng: f.center[0],
          source: "mapbox",
        };
      }
    }
  }

  return null;
}
