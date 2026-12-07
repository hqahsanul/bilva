const REQUEST_PATTERNS = [
  /can you (make|do|create|film|show|explain|upload|cover)/i,
  /please (make|do|explain|show|tutorial|cover|create)/i,
  /need a (video|tutorial|part 2|guide|breakdown|series|post)/i,
  /when is (part 2|the tutorial|the next video|the guide)/i,
  /how do you/i,
  /what (app|tool|software|settings|equipment|camera|mic) do you use/i,
  /tutorial (please|needed|request)/i,
  /make a video/i,
  /would love to see/i,
  /more of this/i,
];

const QUESTION_PATTERNS = [/\?/, /how (to|do|can|did|should)/i, /what (is|are|about)/i, /why (does|did|is)/i, /where (can|do)/i];

const TAXONOMY_RULES: { topic: string; keywords: RegExp[] }[] = [
  { topic: "AI & Automation", keywords: [/ai\b/i, /gpt/i, /claude/i, /llm/i, /prompt/i, /chatgpt/i, /midjourney/i, /agents/i] },
  { topic: "Software Engineering & Dev", keywords: [/code/i, /coding/i, /developer/i, /python/i, /javascript/i, /react/i, /typescript/i, /git/i, /api/i] },
  { topic: "Docker & DevOps", keywords: [/docker/i, /container/i, /kubernetes/i, /k8s/i, /ci\/cd/i, /cloud/i, /aws/i, /deploy/i] },
  { topic: "Video Editing & Production", keywords: [/edit/i, /editing/i, /premiere/i, /capcut/i, /davinci/i, /transitions/i, /color grade/i, /b-roll/i] },
  { topic: "Camera & Gear Setup", keywords: [/camera/i, /lens/i, /lighting/i, /microphone/i, /mic/i, /sony/i, /canon/i, /setup/i, /desk setup/i] },
  { topic: "Monetization & Creator Business", keywords: [/money/i, /monetize/i, /sponsor/i, /sponsorship/i, /brand deal/i, /income/i, /revenue/i, /pricing/i] },
  { topic: "Fitness & Nutrition", keywords: [/workout/i, /gym/i, /diet/i, /protein/i, /routine/i, /fat loss/i, /muscle/i] },
  { topic: "Productivity & Systems", keywords: [/notion/i, /workflow/i, /productivity/i, /time management/i, /routine/i, /focus/i] },
];

export function classifyCommentIntent(text: string): string {
  const t = text.trim();
  if (REQUEST_PATTERNS.some((p) => p.test(t))) return "content_request";
  if (QUESTION_PATTERNS.some((p) => p.test(t))) return "question";
  if (/(disappointed|bad|worst|issue|bug|fail|hate)/i.test(t)) return "complaint";
  if (/(love|amazing|great|awesome|best|favorite|fire|goat)/i.test(t)) return "praise";
  if (/(should|instead|suggest|try|idea)/i.test(t)) return "suggestion";
  return "general";
}

export function extractTopicFromText(text: string): string {
  for (const rule of TAXONOMY_RULES) {
    if (rule.keywords.some((k) => k.test(text))) return rule.topic;
  }
  const words = text
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !/^(this|that|with|from|have|what|your|video|make|please|tutorial)$/i.test(w));
  return words[0] ? words[0].charAt(0).toUpperCase() + words[0].slice(1).toLowerCase() : "General Creator Content";
}
