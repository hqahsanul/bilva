import type { Request } from "express";
import type { Types } from "mongoose";
import { ApiError } from "../errors/index.js";
import type { StoreMiniApp } from "../models/store-mini-app.model.js";
import {
  MINI_APP_RESPONSE_KINDS,
  StoreMiniAppResponseModel,
  type StoreMiniAppResponse,
} from "../models/store-mini-app-response.model.js";
import { clientIpFromRequest, deviceFromRequest, type HeatmapDevice } from "./heatmap.js";
import { isTipCollectorType } from "../wallet/storeTip.js";

type ResponseKind = (typeof MINI_APP_RESPONSE_KINDS)[number];

export function resolveResponseKind(
  appType: string,
  body: { optionId?: string; email?: string; value?: number },
): ResponseKind {
  if (isTipCollectorType(appType)) return "tip";
  if (appType === "countdown") return "remind";
  if (appType === "event_rsvp") return "rsvp";
  if (appType === "poll" || appType === "quiz") return "vote";
  return "other";
}

export function normalizeClientIp(ip: string): string {
  return ip.replace(/^::ffff:/i, "").trim().slice(0, 64);
}

const ONE_PER_DEVICE_KINDS = new Set<ResponseKind>(["vote", "rsvp", "remind"]);

/** Block repeat submissions from the same device, IP, or signed-in user. */
export async function enforceMiniAppAntiAbuse(opts: {
  miniAppId: Types.ObjectId;
  kind: ResponseKind;
  clientIp: string;
  deviceFingerprint?: string;
  visitorUserId?: Types.ObjectId;
}) {
  const { miniAppId, kind, clientIp, deviceFingerprint, visitorUserId } = opts;
  if (!ONE_PER_DEVICE_KINDS.has(kind)) return;

  const fp = deviceFingerprint?.trim();
  const ip = normalizeClientIp(clientIp);
  const or: Record<string, string | Types.ObjectId>[] = [];
  if (fp) or.push({ deviceFingerprint: fp });
  if (ip) or.push({ clientIp: ip });
  if (visitorUserId) or.push({ visitorUserId });

  if (or.length === 0) {
    throw ApiError.badRequest("Device verification is required. Refresh the page and try again.");
  }

  const existing = await StoreMiniAppResponseModel.findOne({
    miniAppId,
    kind: { $in: [...ONE_PER_DEVICE_KINDS] },
    $or: or,
  })
    .select("_id")
    .lean();

  if (existing) {
    throw ApiError.businessRule("You already submitted a response from this device or network.");
  }
}

export type VisitorContext = {
  clientIp: string;
  deviceFingerprint?: string;
  device: HeatmapDevice;
};

export function visitorContextFromRequest(
  req: Request,
  deviceFingerprint?: string,
): VisitorContext {
  return {
    clientIp: normalizeClientIp(clientIpFromRequest(req)),
    deviceFingerprint: deviceFingerprint?.trim().slice(0, 128) || undefined,
    device: deviceFromRequest(req),
  };
}

export async function recordMiniAppResponse(opts: {
  storeId: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  app: Pick<StoreMiniApp, "_id" | "type" | "options">;
  body: { optionId?: string; email?: string; name?: string; value?: number };
  visitorUserId?: Types.ObjectId;
  referenceId?: string;
  valueUSD?: number;
  visitor?: VisitorContext;
}) {
  const { storeId, ownerUserId, app, body, visitorUserId, referenceId, valueUSD, visitor } = opts;
  const kind = resolveResponseKind(app.type, body);
  const option = body.optionId ? app.options?.find((o) => o.id === body.optionId) : undefined;

  await StoreMiniAppResponseModel.create({
    storeId,
    ownerUserId,
    miniAppId: app._id,
    miniAppType: app.type,
    kind,
    optionId: body.optionId,
    optionLabel: option?.label,
    email: body.email?.trim().toLowerCase() || undefined,
    name: body.name?.trim() || undefined,
    valueUSD: valueUSD ?? (typeof body.value === "number" ? body.value : undefined),
    visitorUserId,
    referenceId,
    clientIp: visitor?.clientIp,
    deviceFingerprint: visitor?.deviceFingerprint,
    device: visitor?.device,
  });
}

function maskIp(ip?: string): string | undefined {
  if (!ip) return undefined;
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.***.***`;
  }
  if (ip.includes(":")) return `${ip.slice(0, 12)}…`;
  return ip;
}

export type MiniAppAnalyticsPayload = {
  interactions: number;
  completions: number;
  optionBreakdown: { optionId: string; label: string; votes: number; share: number }[];
  tipTotalUSD: number;
  tipCount: number;
  daily: { date: string; count: number }[];
  byKind: { kind: string; count: number }[];
};

export async function buildMiniAppAnalytics(
  app: Pick<StoreMiniApp, "_id" | "options" | "stats">,
): Promise<MiniAppAnalyticsPayload> {
  const since = new Date();
  since.setDate(since.getDate() - 13);
  since.setHours(0, 0, 0, 0);

  const [responses, dailyAgg, kindAgg, tipAgg] = await Promise.all([
    StoreMiniAppResponseModel.find({ miniAppId: app._id }).sort({ createdAt: -1 }).limit(500).lean(),
    StoreMiniAppResponseModel.aggregate<{ _id: string; count: number }>([
      { $match: { miniAppId: app._id, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    StoreMiniAppResponseModel.aggregate<{ _id: string; count: number }>([
      { $match: { miniAppId: app._id } },
      { $group: { _id: "$kind", count: { $sum: 1 } } },
    ]),
    StoreMiniAppResponseModel.aggregate<{ total: number; count: number }>([
      { $match: { miniAppId: app._id, kind: "tip" } },
      { $group: { _id: null, total: { $sum: "$valueUSD" }, count: { $sum: 1 } } },
    ]),
  ]);

  const voteFromResponses = new Map<string, number>();
  for (const r of responses) {
    if (r.optionId) voteFromResponses.set(r.optionId, (voteFromResponses.get(r.optionId) ?? 0) + 1);
  }

  const options = app.options ?? [];
  const totalVotes = options.reduce((s, o) => s + (o.votes ?? 0), 0) || responses.filter((r) => r.optionId).length;
  const optionBreakdown = options.map((o) => {
    const votes = o.votes ?? voteFromResponses.get(o.id) ?? 0;
    return {
      optionId: o.id,
      label: o.label,
      votes,
      share: totalVotes > 0 ? Math.round((votes / totalVotes) * 1000) / 10 : 0,
    };
  });

  const dailyMap = new Map(dailyAgg.map((d) => [d._id, d.count]));
  const daily: { date: string; count: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    daily.push({ date: key, count: dailyMap.get(key) ?? 0 });
  }

  return {
    interactions: app.stats?.interactions ?? 0,
    completions: app.stats?.completions ?? 0,
    optionBreakdown,
    tipTotalUSD: Math.round((tipAgg[0]?.total ?? 0) * 100) / 100,
    tipCount: tipAgg[0]?.count ?? 0,
    daily,
    byKind: kindAgg.map((k) => ({ kind: k._id, count: k.count })),
  };
}

const emailFilter = {
  email: { $exists: true, $ne: null, $nin: [""] },
} as const;

export function miniAppCollectsEmail(appType: string): boolean {
  return appType === "event_rsvp" || appType === "countdown";
}

export function serializeEmailRow(r: StoreMiniAppResponse & { createdAt?: Date }) {
  return {
    _id: r._id,
    email: r.email!,
    name: r.name,
    optionLabel: r.optionLabel,
    kind: r.kind,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    clientIpMasked: maskIp(r.clientIp ?? undefined),
    device: r.device,
    deviceFingerprint: r.deviceFingerprint,
  };
}

export async function listMiniAppEmails(opts: {
  miniAppId: Types.ObjectId;
  page: number;
  pageSize: number;
}) {
  const page = Math.max(1, opts.page);
  const pageSize = Math.min(50, Math.max(1, opts.pageSize));
  const filter = { miniAppId: opts.miniAppId, ...emailFilter };

  const [rows, total] = await Promise.all([
    StoreMiniAppResponseModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    StoreMiniAppResponseModel.countDocuments(filter),
  ]);

  return {
    data: rows.map(serializeEmailRow),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function exportMiniAppEmails(miniAppId: Types.ObjectId, max = 10_000) {
  const rows = await StoreMiniAppResponseModel.find({ miniAppId, ...emailFilter })
    .sort({ createdAt: -1 })
    .limit(max)
    .lean();
  return rows.map(serializeEmailRow);
}

export function serializeResponse(r: StoreMiniAppResponse & { createdAt?: Date }) {
  return {
    _id: r._id,
    miniAppId: r.miniAppId,
    miniAppType: r.miniAppType,
    kind: r.kind,
    optionId: r.optionId,
    optionLabel: r.optionLabel,
    email: r.email,
    name: r.name,
    valueUSD: r.valueUSD,
    clientIpMasked: maskIp(r.clientIp ?? undefined),
    deviceFingerprint: r.deviceFingerprint,
    device: r.device,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
  };
}
