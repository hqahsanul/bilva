export type ProductColorDoc = {
  name: string;
  hex?: string;
};

function normalizeHex(value: string): string | undefined {
  const v = value.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(v)) return v.toUpperCase();
  if (/^[0-9A-Fa-f]{6}$/.test(v)) return `#${v.toUpperCase()}`;
  return undefined;
}

/** Accept legacy string colours and `{ name, hex }` objects from the API or DB. */
export function sanitizeProductColors(
  list?: (string | ProductColorDoc)[],
): ProductColorDoc[] | undefined {
  if (!list) return undefined;
  const out: ProductColorDoc[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    let name: string;
    let hex: string | undefined;
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (!trimmed) continue;
      name = trimmed;
      hex = normalizeHex(trimmed);
    } else {
      name = item.name?.trim() ?? "";
      if (!name) continue;
      hex = item.hex ? normalizeHex(item.hex) : undefined;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(hex ? { name, hex } : { name });
  }
  return out.slice(0, 40);
}

export function normalizeStoredProductColors(raw: unknown): ProductColorDoc[] {
  if (!Array.isArray(raw)) return [];
  return sanitizeProductColors(raw as (string | ProductColorDoc)[]) ?? [];
}
