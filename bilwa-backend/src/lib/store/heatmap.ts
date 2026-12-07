import type { Request } from "express";
import type { Types } from "mongoose";
import { StoreHeatmapDailyModel } from "../models/store-heatmap-daily.model.js";
import { StoreHeatmapSessionModel } from "../models/store-heatmap-session.model.js";

export type HeatmapClickKind =
  | "link"
  | "product"
  | "social"
  | "view_all"
  | "booking"
  | "lead"
  | "external";

export type HeatmapDevice = "mobile" | "tablet" | "desktop";

export type HeatmapTrackPayload = {
  sessionId: string;
  type: "click" | "scroll" | "session";
  click?: { kind: HeatmapClickKind; id?: string; label: string };
  scrollMilestone?: 25 | 50 | 75 | 100;
};

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Classify visitor device from the User-Agent header. */
export function deviceFromRequest(req: Request): HeatmapDevice {
  const ua = (req.headers["user-agent"] ?? "").toString().toLowerCase();
  if (/ipad|tablet|playbook|silk|kindle|(android(?!.*mobile))/.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini|windows phone/.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

const LOCAL_DEV_COUNTRY = "IN";

/** Client IP from proxy headers or the socket (best effort). */
export function clientIpFromRequest(req: Request): string {
  const xf = req.headers["x-forwarded-for"];
  if (typeof xf === "string") {
    const first = xf.split(",")[0]?.trim();
    if (first) return first;
  }
  if (Array.isArray(xf) && xf[0]) return String(xf[0]).trim();
  return (req.socket?.remoteAddress ?? req.ip ?? "").toString();
}

/** True for loopback and private LAN ranges (typical local dev). */
export function isLocalIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, "").trim().toLowerCase();
  if (!normalized || normalized === "::1" || normalized === "localhost") return true;
  if (normalized.startsWith("127.")) return true;
  if (normalized.startsWith("10.")) return true;
  if (normalized.startsWith("192.168.")) return true;
  if (normalized.startsWith("169.254.")) return true;
  const m = /^172\.(\d+)\./.exec(normalized);
  if (m) {
    const octet = Number(m[1]);
    if (octet >= 16 && octet <= 31) return true;
  }
  return false;
}

/** Best-effort geo from CDN / proxy headers (no external API). Local IPs default to India. */
export function geoFromRequest(req: Request): { country?: string; region?: string } {
  const h = req.headers;
  const country =
    (typeof h["cf-ipcountry"] === "string" && h["cf-ipcountry"]) ||
    (typeof h["x-vercel-ip-country"] === "string" && h["x-vercel-ip-country"]) ||
    (typeof h["cloudfront-viewer-country"] === "string" && h["cloudfront-viewer-country"]) ||
    undefined;
  const region =
    (typeof h["x-vercel-ip-country-region"] === "string" && h["x-vercel-ip-country-region"]) ||
    undefined;

  if (!country || country === "XX" || country === "T1") {
    if (isLocalIp(clientIpFromRequest(req))) return { country: LOCAL_DEV_COUNTRY };
    return {};
  }
  return { country: country.toUpperCase().slice(0, 2), region: region?.slice(0, 80) };
}

async function ensureDaily(storeId: Types.ObjectId, date: string) {
  await StoreHeatmapDailyModel.updateOne(
    { storeId, date },
    { $setOnInsert: { storeId, date } },
    { upsert: true },
  );
}

async function bumpButton(
  storeId: Types.ObjectId,
  date: string,
  key: string,
  label: string,
  kind: string,
) {
  await ensureDaily(storeId, date);
  const updated = await StoreHeatmapDailyModel.updateOne(
    { storeId, date, "buttons.key": key },
    { $inc: { "buttons.$.clicks": 1 } },
  );
  if (!updated.modifiedCount) {
    await StoreHeatmapDailyModel.updateOne(
      { storeId, date },
      { $push: { buttons: { key, label, kind, clicks: 1 } } },
    );
  }
}

async function bumpLocation(storeId: Types.ObjectId, date: string, country: string, region?: string) {
  await ensureDaily(storeId, date);
  const filter = region
    ? { storeId, date, locations: { $elemMatch: { country, region } } }
    : { storeId, date, locations: { $elemMatch: { country, region: { $exists: false } } } };
  const updated = await StoreHeatmapDailyModel.updateOne(filter, { $inc: { "locations.$.visitors": 1 } });
  if (!updated.modifiedCount) {
    await StoreHeatmapDailyModel.updateOne(
      { storeId, date },
      { $push: { locations: { country, ...(region ? { region } : {}), visitors: 1 } } },
    );
  }
}

async function bumpDevice(storeId: Types.ObjectId, date: string, device: HeatmapDevice) {
  await ensureDaily(storeId, date);
  const field =
    device === "mobile" ? "deviceMobile" : device === "tablet" ? "deviceTablet" : "deviceDesktop";
  await StoreHeatmapDailyModel.updateOne({ storeId, date }, { $inc: { [field]: 1 } });
}

export async function recordStoreHeatmap(
  storeId: Types.ObjectId,
  payload: HeatmapTrackPayload,
  meta: { country?: string; region?: string; device?: HeatmapDevice },
): Promise<void> {
  const date = todayUTC();
  const { sessionId, type } = payload;
  const geo = { country: meta.country, region: meta.region };

  /** Atomically create session row; safe under concurrent view/heatmap calls. */
  async function ensureSession(): Promise<boolean> {
    const res = await StoreHeatmapSessionModel.updateOne(
      { storeId, sessionId, date },
      {
        $setOnInsert: {
          storeId,
          sessionId,
          date,
          country: geo.country,
          region: geo.region,
          device: meta.device,
          scrollMilestones: [],
        },
      },
      { upsert: true },
    );
    const inserted = (res.upsertedCount ?? 0) > 0;
    if (!inserted) return false;
    await StoreHeatmapDailyModel.updateOne(
      { storeId, date },
      { $inc: { sessions: 1 }, $setOnInsert: { storeId, date } },
      { upsert: true },
    );
    if (geo.country) await bumpLocation(storeId, date, geo.country, geo.region);
    if (meta.device) await bumpDevice(storeId, date, meta.device);
    return true;
  }

  if (type === "session") {
    const inserted = await ensureSession();
    if (!inserted && geo.country) {
      const existing = await StoreHeatmapSessionModel.findOne({ storeId, sessionId, date }).lean();
      if (existing && !existing.country) {
        await StoreHeatmapSessionModel.updateOne(
          { _id: existing._id },
          { $set: { country: geo.country, region: geo.region } },
        );
        await bumpLocation(storeId, date, geo.country, geo.region);
      }
    }
    return;
  }

  if (type === "click" && payload.click) {
    const { kind, id, label } = payload.click;
    const key = id ? `${kind}:${id}` : kind;
    await bumpButton(storeId, date, key, label.slice(0, 120), kind);
    await ensureDaily(storeId, date);
    const sess = await StoreHeatmapSessionModel.findOne({ storeId, sessionId, date }).lean();
    if (!sess) await ensureSession();
  }

  if (type === "scroll" && payload.scrollMilestone) {
    const milestone = payload.scrollMilestone;
    let sess = await StoreHeatmapSessionModel.findOne({ storeId, sessionId, date });
    if (!sess) {
      await ensureSession();
      sess = await StoreHeatmapSessionModel.findOne({ storeId, sessionId, date });
    }
    if (!sess) return;
    if (sess.scrollMilestones?.includes(milestone)) return;
    await StoreHeatmapSessionModel.updateOne(
      { _id: sess._id },
      { $addToSet: { scrollMilestones: milestone } },
    );
    await ensureDaily(storeId, date);
    const field =
      milestone === 25 ? "scroll25" : milestone === 50 ? "scroll50" : milestone === 75 ? "scroll75" : "scroll100";
    await StoreHeatmapDailyModel.updateOne({ storeId, date }, { $inc: { [field]: 1 } });
  }
}

export async function aggregateHeatmap(storeId: Types.ObjectId, sinceDate: string) {
  const rows = await StoreHeatmapDailyModel.find({ storeId, date: { $gte: sinceDate } }).lean();

  const buttonMap = new Map<string, { key: string; label: string; kind: string; clicks: number }>();
  const locationMap = new Map<string, { country: string; region?: string; visitors: number }>();
  let scroll25 = 0;
  let scroll50 = 0;
  let scroll75 = 0;
  let scroll100 = 0;
  let sessions = 0;
  let deviceMobile = 0;
  let deviceTablet = 0;
  let deviceDesktop = 0;

  for (const row of rows) {
    sessions += row.sessions ?? 0;
    scroll25 += row.scroll25 ?? 0;
    scroll50 += row.scroll50 ?? 0;
    scroll75 += row.scroll75 ?? 0;
    scroll100 += row.scroll100 ?? 0;
    deviceMobile += row.deviceMobile ?? 0;
    deviceTablet += row.deviceTablet ?? 0;
    deviceDesktop += row.deviceDesktop ?? 0;
    for (const b of row.buttons ?? []) {
      const prev = buttonMap.get(b.key);
      if (prev) prev.clicks += b.clicks ?? 0;
      else buttonMap.set(b.key, { key: b.key, label: b.label, kind: b.kind, clicks: b.clicks ?? 0 });
    }
    for (const loc of row.locations ?? []) {
      const k = `${loc.country}|${loc.region ?? ""}`;
      const prev = locationMap.get(k);
      if (prev) prev.visitors += loc.visitors ?? 0;
      else locationMap.set(k, { country: loc.country, region: loc.region ?? undefined, visitors: loc.visitors ?? 0 });
    }
  }

  const topButtons = [...buttonMap.values()].sort((a, b) => b.clicks - a.clicks).slice(0, 12);
  const locations = [...locationMap.values()].sort((a, b) => b.visitors - a.visitors).slice(0, 12);
  const scrollDepth = {
    sessions,
    milestones: [
      { depth: 25, visitors: scroll25 },
      { depth: 50, visitors: scroll50 },
      { depth: 75, visitors: scroll75 },
      { depth: 100, visitors: scroll100 },
    ],
  };

  const devices = [
    { device: "mobile", visitors: deviceMobile },
    { device: "desktop", visitors: deviceDesktop },
    { device: "tablet", visitors: deviceTablet },
  ].filter((d) => d.visitors > 0);

  return { topButtons, scrollDepth, locations, devices };
}
