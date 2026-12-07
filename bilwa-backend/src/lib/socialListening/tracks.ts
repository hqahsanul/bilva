import { newId } from "../utils/id.js";
import { BrandModel } from "../models/brand.model.js";

export const MAX_LISTENING_TRACKS = 5;

export type ListeningTrack = {
  id: string;
  label: string;
  topic?: string;
  keywords?: string;
  competitors?: string[];
};

export function trackDisplayLabel(t: ListeningTrack) {
  if (t.label?.trim()) return t.label.trim();
  if (t.topic?.trim()) return t.topic.trim();
  if (t.keywords?.trim()) return t.keywords.trim().slice(0, 40);
  if (t.competitors?.length) return t.competitors[0];
  return "Untitled";
}

export function normalizeTrackInput(raw: {
  id?: string;
  label?: string;
  topic?: string;
  keywords?: string;
  competitors?: string[];
}): ListeningTrack | null {
  const topic = raw.topic?.trim();
  const keywords = raw.keywords?.trim();
  const competitors = (raw.competitors ?? []).map((c) => c.trim()).filter(Boolean).slice(0, 5);
  if (!topic && !keywords && competitors.length === 0) return null;

  const label =
    raw.label?.trim() ||
    topic ||
    keywords?.split(/[,;]/)[0]?.trim() ||
    (competitors.length ? `vs ${competitors.slice(0, 2).join(", ")}` : "Listening");

  return {
    id: raw.id?.trim() || newId("lnt"),
    label: label.slice(0, 80),
    topic: topic || undefined,
    keywords: keywords || undefined,
    competitors: competitors.length ? competitors : undefined,
  };
}

export async function getBrandListeningTracks(brandPubId: string): Promise<ListeningTrack[]> {
  const brand = await BrandModel.findOne({ pub_id: brandPubId }).lean();
  if (!brand) return [];
  const tracks = (brand.listeningTracks ?? []) as ListeningTrack[];
  if (tracks.length > 0) return tracks.slice(0, MAX_LISTENING_TRACKS);

  const defaultTrack: ListeningTrack = {
    id: newId("lnt"),
    label: brand.name,
    topic: brand.name,
  };
  await BrandModel.findOneAndUpdate({ pub_id: brandPubId }, { listeningTracks: [defaultTrack] });
  return [defaultTrack];
}

export async function saveBrandListeningTracks(
  brandId: string,
  inputs: Array<Partial<ListeningTrack> & { topic?: string; keywords?: string; competitors?: string[] }>,
) {
  const normalized = inputs
    .map((t) => normalizeTrackInput(t))
    .filter((t): t is ListeningTrack => Boolean(t))
    .slice(0, MAX_LISTENING_TRACKS);

  if (normalized.length === 0) {
    throw new Error("At least one listening track is required");
  }

  const brand = await BrandModel.findOneAndUpdate(
    { pub_id: brandId },
    { listeningTracks: normalized },
    { new: true },
  ).lean();
  return (brand?.listeningTracks ?? normalized) as ListeningTrack[];
}

export async function getListeningTrack(brandId: string, trackId: string) {
  const tracks = await getBrandListeningTracks(brandId);
  return tracks.find((t) => t.id === trackId) ?? null;
}
