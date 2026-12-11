import type { BilvaHeroSlide } from "@/data/bilva/hero";
import type { BestSellerProduct } from "@/data/bilva/best-sellers";
import type { SignatureFeaturedPiece, SignatureStackPiece } from "@/data/bilva/signature";
import {
  type CatalogProductCard,
  fetchCatalogProducts,
  fetchLandingContent,
  fetchMetalRates,
  ratePerGram,
  sectionPayload,
} from "@/lib/bilva-landing-content";
import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

export function catalogToBestSeller(card: CatalogProductCard): BestSellerProduct {
  return {
    id: card.sku,
    title: card.title,
    subtitle: card.subtitle,
    price: card.price,
    numericPrice: card.numericPrice,
    imageSrc: card.imageSrc,
    imageAlt: card.imageAlt,
    href: card.href,
  };
}

export function catalogToSignaturePieces(
  cards: CatalogProductCard[],
  featuredSku?: string | null,
): { featured: SignatureFeaturedPiece; stack: SignatureStackPiece[] } | null {
  if (!cards.length) return null;
  const ordered = featuredSku
    ? [...cards].sort((a, b) =>
        a.sku === featuredSku ? -1 : b.sku === featuredSku ? 1 : 0,
      )
    : cards;
  const [first, ...rest] = ordered;
  const mapPiece = (
    p: CatalogProductCard,
    index: number,
    tone: "cream" | "sage",
  ): SignatureStackPiece => ({
    id: p.sku,
    badge: `${String(index + 1).padStart(2, "0")} / SIGNATURE`,
    title: p.title,
    subtitle: p.subtitle,
    price: p.price,
    href: p.href,
    imageSrc: p.imageSrc,
    imageAlt: p.imageAlt,
    cardTone: tone,
  });

  const featured = mapPiece(first, 0, "cream");
  const { cardTone: _c, ...featuredBase } = featured;
  const featuredPiece: SignatureFeaturedPiece = featuredBase;

  const stack = rest.map((p, i) => mapPiece(p, i + 1, i % 2 === 0 ? "sage" : "cream"));
  return { featured: featuredPiece, stack };
}

type ProductShelfPayload = {
  productSkus?: string[];
  featuredSku?: string | null;
} & Record<string, unknown>;

/**
 * @returns `[]` when CMS has no SKUs / empty catalog;
 *          `null` when the catalog API failed (caller may fall back to static);
 *          product cards when resolved.
 */
async function resolveShelfProducts(
  payload: ProductShelfPayload,
): Promise<CatalogProductCard[] | null> {
  const skus = (payload.productSkus ?? []).map((s) => s.trim()).filter(Boolean);
  if (!skus.length) return [];
  return fetchCatalogProducts(skus);
}

export async function loadBilvaLandingPageProps(): Promise<BilvaLandingPageProps> {
  const [homeSections, globalSections, rates] = await Promise.all([
    fetchLandingContent("home"),
    fetchLandingContent("global"),
    fetchMetalRates(),
  ]);

  const props: BilvaLandingPageProps = {};

  const hero = sectionPayload<{ slides?: BilvaHeroSlide[] }>(homeSections, "hero");
  if (hero) props.hero = hero;

  const metalRates = sectionPayload<Record<string, string>>(homeSections, "metal-rates");
  if (metalRates) props.metalRates = metalRates;
  props.metalSpot = {
    gold24k: ratePerGram(rates, "Gold", "24k"),
    silver999: ratePerGram(rates, "Silver", "999"),
  };

  const collections = sectionPayload<NonNullable<BilvaLandingPageProps["collections"]>>(
    homeSections,
    "collections",
  );
  if (collections) props.collections = collections;

  const bestPayload = sectionPayload<ProductShelfPayload>(homeSections, "best-sellers");
  if (bestPayload) {
    const catalog = await resolveShelfProducts(bestPayload);
    props.bestSellers = {
      ...bestPayload,
      // undefined products → component static fallback (API down).
      // [] → CMS-driven empty shelf.
      products:
        catalog === null ? undefined : catalog.map(catalogToBestSeller),
    };
  }

  const signaturePayload = sectionPayload<ProductShelfPayload>(homeSections, "signature");
  if (signaturePayload) {
    const catalog = await resolveShelfProducts(signaturePayload);
    props.signature = {
      ...signaturePayload,
      signatureProducts:
        catalog === null
          ? undefined
          : catalog.length
            ? catalogToSignaturePieces(catalog, signaturePayload.featuredSku ?? null)
            : null,
    };
  }

  const legacy = sectionPayload<NonNullable<BilvaLandingPageProps["legacy"]>>(homeSections, "legacy");
  if (legacy) props.legacy = legacy;

  const smallDenominations = sectionPayload<NonNullable<BilvaLandingPageProps["smallDenominations"]>>(
    homeSections,
    "small-denominations",
  );
  if (smallDenominations) props.smallDenominations = smallDenominations;

  const gifting = sectionPayload<NonNullable<BilvaLandingPageProps["gifting"]>>(homeSections, "gifting");
  if (gifting) props.gifting = gifting;

  const howItWorks = sectionPayload<NonNullable<BilvaLandingPageProps["howItWorks"]>>(
    homeSections,
    "how-it-works",
  );
  if (howItWorks) props.howItWorks = howItWorks;

  const confidence = sectionPayload<NonNullable<BilvaLandingPageProps["confidence"]>>(
    homeSections,
    "confidence",
  );
  if (confidence) props.confidence = confidence;

  const nav = sectionPayload<NonNullable<BilvaLandingPageProps["nav"]>>(globalSections, "nav");
  if (nav) props.nav = nav;

  const footer = sectionPayload<NonNullable<BilvaLandingPageProps["footer"]>>(globalSections, "footer");
  if (footer) props.footer = footer;

  return props;
}