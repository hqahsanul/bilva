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
  sku: string;
  title: string;
  subtitle: string;
  price: string;
  numericPrice: number;
  imageSrc: string;
  imageAlt: string;
  href: string;
};

export async function fetchLandingContent(
  pageKey: string,
): Promise<LandingSectionDto[] | null> {
  try {
    const res = await fetch(
      `${apiBase()}/landing/content?page=${encodeURIComponent(pageKey)}`,
      {
        next: {
          revalidate: 30,
          tags: ["landing-content", `landing-content:${pageKey}`],
        },
      },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { items?: LandingSectionDto[] };
    // Empty array means API is up but no sections — do not treat as total failure.
    const items = body.items ?? [];
    return items
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch {
    return null;
  }
}

export async function fetchCatalogProducts(
  skus: string[],
): Promise<CatalogProductCard[] | null> {
  const clean = skus.map((s) => s.trim()).filter(Boolean).slice(0, 50);
  if (!clean.length) return null;
  try {
    const res = await fetch(
      `${apiBase()}/catalog/products?skus=${encodeURIComponent(clean.join(","))}`,
      {
        next: {
          revalidate: 30,
          tags: ["catalog-products"],
        },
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

export function sectionByType<T extends Record<string, unknown>>(
  sections: LandingSectionDto[] | null | undefined,
  type: string,
): T | null {
  if (!sections?.length) return null;
  const found = sections.find((s) => s.type === type && s.enabled);
  if (!found?.payload || typeof found.payload !== "object") return null;
  return found.payload as T;
}
