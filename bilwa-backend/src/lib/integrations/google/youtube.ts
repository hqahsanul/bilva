export type YoutubeChannel = {
  id: string;
  title: string;
  customUrl?: string;
  subscriberCount: number;
  viewCount: number;
  videoCount: number;
};

type YoutubeChannelsResponse = {
  items?: Array<{
    id: string;
    snippet?: { title?: string; customUrl?: string };
    statistics?: {
      subscriberCount?: string;
      viewCount?: string;
      videoCount?: string;
    };
  }>;
  error?: { message?: string };
};

export async function fetchMyYoutubeChannel(accessToken: string): Promise<YoutubeChannel> {
  const params = new URLSearchParams({
    part: "snippet,statistics",
    mine: "true",
  });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/channels?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await res.json()) as YoutubeChannelsResponse;
  if (!res.ok) {
    throw new Error(data.error?.message ?? "Failed to load YouTube channel");
  }
  const item = data.items?.[0];
  if (!item?.id) {
    throw new Error("No YouTube channel found on this Google account");
  }
  const stats = item.statistics;
  return {
    id: item.id,
    title: item.snippet?.title?.trim() || item.id,
    customUrl: item.snippet?.customUrl?.trim() || undefined,
    subscriberCount: Number(stats?.subscriberCount ?? 0),
    viewCount: Number(stats?.viewCount ?? 0),
    videoCount: Number(stats?.videoCount ?? 0),
  };
}

export function youtubeChannelUrl(channel: Pick<YoutubeChannel, "id" | "customUrl">) {
  if (channel.customUrl) {
    const handle = channel.customUrl.startsWith("@") ? channel.customUrl : `@${channel.customUrl}`;
    return `https://www.youtube.com/${handle}`;
  }
  return `https://www.youtube.com/channel/${channel.id}`;
}

export function youtubeChannelHandle(channel: Pick<YoutubeChannel, "id" | "title" | "customUrl">) {
  if (channel.customUrl) return channel.customUrl.replace(/^@/, "").replace(/^\/+/, "");
  return channel.title.replace(/\s+/g, "").toLowerCase() || channel.id;
}

/** Public channel lookup by @handle or channel id (YouTube Data API key). */
export async function fetchYoutubeChannelByHandle(handle: string, apiKey: string): Promise<number | null> {
  const raw = handle.trim().replace(/^@+/, "");
  if (!raw) return null;

  const readSubscribers = (data: YoutubeChannelsResponse): number | null => {
    const n = Number(data.items?.[0]?.statistics?.subscriberCount ?? NaN);
    return Number.isFinite(n) ? n : null;
  };

  const forHandle = new URLSearchParams({ part: "statistics", forHandle: raw, key: apiKey });
  let res = await fetch(`https://www.googleapis.com/youtube/v3/channels?${forHandle.toString()}`);
  let data = (await res.json()) as YoutubeChannelsResponse;
  if (res.ok) {
    const subs = readSubscribers(data);
    if (subs != null) return subs;
  }

  if (/^UC[\w-]{20,}$/i.test(raw)) {
    const byId = new URLSearchParams({ part: "statistics", id: raw, key: apiKey });
    res = await fetch(`https://www.googleapis.com/youtube/v3/channels?${byId.toString()}`);
    data = (await res.json()) as YoutubeChannelsResponse;
    if (res.ok) return readSubscribers(data);
  }

  const search = new URLSearchParams({
    part: "snippet,statistics",
    type: "channel",
    q: raw,
    maxResults: "1",
    key: apiKey,
  });
  res = await fetch(`https://www.googleapis.com/youtube/v3/search?${search.toString()}`);
  const searchData = (await res.json()) as {
    items?: Array<{ id?: { channelId?: string } }>;
  };
  const channelId = searchData.items?.[0]?.id?.channelId;
  if (!channelId) return null;

  const byId = new URLSearchParams({ part: "statistics", id: channelId, key: apiKey });
  res = await fetch(`https://www.googleapis.com/youtube/v3/channels?${byId.toString()}`);
  data = (await res.json()) as YoutubeChannelsResponse;
  if (!res.ok) return null;
  return readSubscribers(data);
}
