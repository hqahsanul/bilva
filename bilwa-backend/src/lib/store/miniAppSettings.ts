import { Types } from "mongoose";
import { normalizeMediaForStorage, serializeMediaValue } from "../storage/mediaKey.js";
import { StoreMiniAppModel } from "../models/store-mini-app.model.js";

const COVER_KEY = "coverImageUrl";
const COVER_TYPES = new Set(["event_rsvp", "countdown"]);

function normalizeCoverImage(out: Record<string, unknown>) {
  if (typeof out[COVER_KEY] === "string") {
    const normalized = normalizeMediaForStorage(out[COVER_KEY]);
    if (!normalized) delete out[COVER_KEY];
    else out[COVER_KEY] = normalized;
  }
}

export function normalizeMiniAppSettings(type: string, settings?: Record<string, unknown>) {
  if (!settings || typeof settings !== "object") return settings;
  const out = { ...settings };
  if (COVER_TYPES.has(type)) normalizeCoverImage(out);
  return out;
}

export function serializeMiniAppSettings(type: string, settings?: Record<string, unknown>) {
  if (!settings || typeof settings !== "object") return settings;
  const out = { ...settings };
  if (COVER_TYPES.has(type) && typeof out[COVER_KEY] === "string") {
    out[COVER_KEY] = serializeMediaValue(out[COVER_KEY]) ?? out[COVER_KEY];
  }
  return out;
}

export function serializeMiniApp<T extends { pub_id: string; type: string; settings?: unknown }>(app: T): T {
  const settings =
    app.settings && typeof app.settings === "object"
      ? serializeMiniAppSettings(app.type, app.settings as Record<string, unknown>)
      : app.settings;
  return {
    ...app,
    _id: app.pub_id,
    settings,
  } as T;
}

export function serializeMiniApps<T extends { pub_id: string; type: string; settings?: unknown }>(apps: T[]): T[] {
  return apps.map(serializeMiniApp);
}

/** Public + owner routes accept `pub_id` (`sma_…`) or legacy Mongo `_id` strings. */
export async function findStoreMiniAppByClientId(
  storeId: Types.ObjectId,
  id: string,
  opts?: { active?: boolean },
) {
  const filter: Record<string, unknown> = { storeId };
  if (opts?.active) filter.active = true;
  const byPub = await StoreMiniAppModel.findOne({ ...filter, pub_id: id });
  if (byPub) return byPub;
  if (/^[a-f0-9]{24}$/i.test(id)) {
    return StoreMiniAppModel.findOne({ ...filter, _id: id });
  }
  return null;
}
