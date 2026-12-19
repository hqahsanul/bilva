import { apiBase } from "@/lib/bilva-api-base";

export type LandingSectionDto = {
  id: string;
  pageKey: string;
  sectionKey: string;
  type: string;
  label: string;
  sortOrder: number;
  enabled: boolean;
  payload: Record<string, unknown>;
};

export type CatalogProductCard = {
  stock?: number;
  description?: string;
  photos?: string[];
  certificates?: { name: string; url: string }[];
  sku: string;
  title: string;
  subtitle: string;
  price: string;
  numericPrice: number;
  imageSrc: string;
  imageAlt: string;
  href: string;
  metal?: string;
  purity?: string;
  weightG?: number | null;
  finish?: string;
  design?: string;
  shape?: string;
  hallmark?: string;
  productType?: string;
  category?: string;
  categoryId?: string;
  collectionName?: string;
  tags?: string[];
};

export async function fetchLandingContent(pageKey: string): Promise<LandingSectionDto[] | null> {
  try {
    const res = await fetch(`${apiBase()}/landing/content?page=${encodeURIComponent(pageKey)}`, {
      next: {
        revalidate: 30,
        tags: ["landing-content", `landing-content:${pageKey}`],
      },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: LandingSectionDto[] };
    // Empty array means API is up but no sections — do not treat as total failure.
    const items = body.items ?? [];
    return items.slice().sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch {
    return null;
  }
}

export async function fetchCatalogListing(input: {
  collection?: string;
  q?: string;
}): Promise<CatalogProductCard[] | null> {
  const params = new URLSearchParams();
  if (input.collection) params.set("collection", input.collection);
  if (input.q) params.set("q", input.q);
  if (!params.toString()) return [];
  try {
    const res = await fetch(`${apiBase()}/catalog/products?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: CatalogProductCard[] };
    return body.items ?? [];
  } catch {
    return null;
  }
}

export async function fetchCatalogProducts(skus: string[]): Promise<CatalogProductCard[] | null> {
  const clean = skus
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);
  if (!clean.length) return null;
  try {
    const res = await fetch(
      `${apiBase()}/catalog/products?skus=${encodeURIComponent(clean.join(","))}`,
      {
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: CatalogProductCard[] };
    return body.items ?? [];
  } catch {
    return null;
  }
}

export function sectionPayload<T extends Record<string, unknown>>(
  sections: LandingSectionDto[] | null | undefined,
  sectionKey: string,
): T | null {
  if (!sections?.length) return null;
  const found = sections.find((s) => s.sectionKey === sectionKey && s.enabled);
  if (!found?.payload || typeof found.payload !== "object") return null;
  return found.payload as T;
}

export type MetalRateQuote = {
  metal: string;
  purity: string;
  ratePerGram: number;
  currency: string;
  updatedAt?: string | null;
};

/** Published gram rates from CRM. `null` when the request fails. */
export async function fetchMetalRates(): Promise<MetalRateQuote[] | null> {
  try {
    const res = await fetch(`${apiBase()}/catalog/metal-rates`, {
      next: { revalidate: 30, tags: ["metal-rates"] },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: MetalRateQuote[] };
    return Array.isArray(body.items) ? body.items : [];
  } catch {
    return null;
  }
}

export function ratePerGram(
  rates: MetalRateQuote[] | null | undefined,
  metal: "Gold" | "Silver",
  purityHint: string,
): number | null {
  if (!rates?.length) return null;
  const hint = purityHint.toLowerCase();
  const match = rates.find(
    (rate) =>
      rate.metal === metal && rate.purity.toLowerCase().includes(hint) && rate.ratePerGram > 0,
  );
  return match ? match.ratePerGram : null;
}

export function formatInrRate(value: number) {
  const digits = Number.isInteger(value) ? 0 : 2;
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function sectionByType<T extends Record<string, unknown>>(
  sections: LandingSectionDto[] | null | undefined,
  type: string,
): T | null {
  if (!sections?.length) return null;
  const found = sections.find((s) => s.type === type && s.enabled);
  if (!found?.payload || typeof found.payload !== "object") return null;
  return found.payload as T;
}

export type CatalogCategory = { pub_id: string; parentId?: string | null; name: string; slug: string };
export async function fetchSearchCatalog() {
  try {
    const response = await fetch(apiBase() + "/catalog/products?collection=search", { cache: "no-store" });
    if (!response.ok) return null;
    const body = await response.json() as { categories: CatalogCategory[]; items: CatalogProductCard[] };
    return Array.isArray(body.categories) && Array.isArray(body.items) ? body : null;
  } catch {
    return null;
  }
}

export function categoryLinks(categories: CatalogCategory[], items: CatalogProductCard[]) {
  const byId = new Map(categories.map(c => [c.pub_id, c]));
  const byName = new Map(categories.map(c => [c.name, c]));
  const images = new Map<string, string>();
  for (const p of items) {
    const category = p.categoryId ? byId.get(p.categoryId) : byName.get(p.category ?? "");
    if (!category) continue;
    for (const id of [category.pub_id, category.parentId]) {
      if (id && !images.has(id)) images.set(id, p.imageSrc);
    }
  }
  return categories.map(c => ({
    ...c, label: c.name, href: "/search?category=" + encodeURIComponent(c.slug), image: images.get(c.pub_id),
  }));
}
