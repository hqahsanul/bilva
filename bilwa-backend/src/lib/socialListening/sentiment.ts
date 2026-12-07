import type { Mention, SentimentLabel } from "./types.js";

/**
 * Lightweight AFINN/VADER-style lexicon. Free, fast, no API cost — used to score
 * every mention. The AI layer (OpenRouter) adds the narrative summary on top.
 */
const POSITIVE: Record<string, number> = {
  love: 3, loved: 3, loves: 3, amazing: 3, awesome: 3, excellent: 3, great: 2, good: 2,
  best: 3, fantastic: 3, perfect: 3, happy: 2, recommend: 2, recommended: 2, win: 2, winning: 2,
  trusted: 2, reliable: 2, innovative: 2, beautiful: 2, impressive: 2, quality: 1, helpful: 2,
  fast: 1, smooth: 1, worth: 1, glad: 2, enjoy: 2, enjoyed: 2, favorite: 2, success: 2,
  successful: 2, growth: 1, popular: 2, premium: 1, stunning: 3, brilliant: 3, superb: 3,
};

const NEGATIVE: Record<string, number> = {
  hate: -3, hated: -3, terrible: -3, awful: -3, worst: -3, bad: -2, poor: -2, broken: -2,
  scam: -3, fraud: -3, lawsuit: -3, controversy: -2, scandal: -3, boycott: -3, recall: -2,
  disappointed: -2, disappointing: -2, slow: -1, buggy: -2, crash: -2, fail: -2, failed: -2,
  failure: -2, refund: -1, overpriced: -2, useless: -3, garbage: -3, fake: -2, spam: -2,
  annoying: -2, frustrating: -2, complaint: -2, complaints: -2, decline: -2, criticism: -2,
  problem: -1, issues: -1, ripoff: -3, misleading: -2, dishonest: -3,
};

const NEGATORS = new Set(["not", "no", "never", "without", "isnt", "wasnt", "dont", "cant", "wont"]);

function tokenize(text: string) {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9#@\s']/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Returns a normalized sentiment score in [-1, 1] and a label. */
export function scoreSentiment(text: string): { score: number; label: SentimentLabel } {
  const tokens = tokenize(text);
  if (tokens.length === 0) return { score: 0, label: "neutral" };

  let sum = 0;
  let hits = 0;
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i].replace(/^[#@]/, "");
    const base = POSITIVE[word] ?? NEGATIVE[word];
    if (base === undefined) continue;
    const prev = tokens[i - 1]?.replace(/[^a-z]/g, "");
    const negated = prev ? NEGATORS.has(prev) : false;
    sum += negated ? -base : base;
    hits += 1;
  }
  if (hits === 0) return { score: 0, label: "neutral" };

  // Normalize: divide by hits then squash so a couple of strong words don't max it.
  const raw = sum / Math.max(2, hits);
  const score = Math.max(-1, Math.min(1, raw / 3));
  const label: SentimentLabel = score > 0.12 ? "positive" : score < -0.12 ? "negative" : "neutral";
  return { score, label };
}

/** Scores a batch of mentions in place (returns the same array for chaining). */
export function applySentiment(mentions: Mention[]): Mention[] {
  for (const m of mentions) {
    if (m.sentimentLabel) continue;
    const { score, label } = scoreSentiment([m.title, m.text].filter(Boolean).join(". "));
    m.sentimentScore = Number(score.toFixed(3));
    m.sentimentLabel = label;
  }
  return mentions;
}
