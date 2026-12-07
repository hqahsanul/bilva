export type MentionSource =
  | "reddit"
  | "youtube"
  | "news"
  | "wikipedia"
  | "web"
  | "x"
  | "tiktok"
  | "instagram"
  | "provider";

export type SentimentLabel = "positive" | "neutral" | "negative";

/** Normalized mention — every connector maps its payload into this shape. */
export type Mention = {
  id: string;
  source: MentionSource;
  /** Human-friendly source label, e.g. "Reddit" or "Provider · SocialFeed". */
  sourceLabel: string;
  url: string;
  author?: string;
  authorFollowers?: number;
  title?: string;
  text: string;
  /** ISO timestamp. */
  publishedAt: string;
  metrics: {
    likes?: number;
    comments?: number;
    shares?: number;
    upvotes?: number;
    views?: number;
  };
  /** Estimated audience reached by this mention. */
  estimatedReach: number;
  hashtags: string[];
  lang?: string;
  region?: string;
  /** Filled by the sentiment pass. */
  sentimentScore?: number; // -1..1
  sentimentLabel?: SentimentLabel;
  /** 0–10 influence score (reach + author followers), filled before aggregation. */
  influence?: number;
};

export type ConnectorContext = {
  /** Full normalized query string. */
  query: string;
  /** Individual keyword tokens (brand name + extra keywords). */
  keywords: string[];
  brandName: string;
  /** Max mentions to request from this connector. */
  limit: number;
  /** Look-back window in days. */
  sinceDays: number;
};

export type Connector = {
  id: string;
  label: string;
  /** Tier 0 connectors are free/real; Tier 1 are 3rd-party providers. */
  tier: 0 | 1;
  /** True when this connector hit a live API (vs returning dummy data). */
  isLive: () => boolean;
  /** Whether to run this connector at all in the current environment. */
  enabled: () => boolean;
  fetchMentions: (ctx: ConnectorContext) => Promise<Mention[]>;
};
