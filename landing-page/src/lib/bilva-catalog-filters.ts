import { apiBase } from "@/lib/bilva-api-base";

export type CatalogFilterSurface =
  | "gifting"
  | "corporate"
  | "coins-bars"
  | "silver-coins-bars"
  | "search"
  | "gemstones"
  | "rudraksh"
  | "best-sellers"
  | "signature";

export type LiveFilterOption = {
  id: string;
  label: string;
  color?: string;
  sortOrder?: number;
};

export type LiveFilterGroup = {
  id?: string;
  key: string;
  label: string;
  type?: string;
  note?: string;
  sortOrder?: number;
  options: LiveFilterOption[];
};

export async function fetchCatalogFilters(
  surface: CatalogFilterSurface,
): Promise<LiveFilterGroup[] | null> {
  try {
    const res = await fetch(
      `${apiBase()}/catalog/filters?surface=${encodeURIComponent(surface)}`,
      { next: { revalidate: 30 } },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: LiveFilterGroup[] };
    const items = body.items ?? [];
    if (!items.length) return null;
    return items
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((g) => ({
        ...g,
        options: (g.options ?? [])
          .slice()
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
      }));
  } catch {
    return null;
  }
}

/** Map API groups into the `{ id, label, options: {id,label}[] }` shape used by list pages. */
export function toListFilterGroups(groups: LiveFilterGroup[]) {
  return groups.map((g) => ({
    id: g.key,
    label: g.label,
    options: g.options.map((o) => ({ id: o.id, label: o.label })),
  }));
}
