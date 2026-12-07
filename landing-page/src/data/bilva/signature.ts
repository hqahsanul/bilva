import {
  GIFTING_CATALOGUE_PATH,
  GOLD_COINS_AND_BARS_PATH,
  LAKSHMI_GOLD_COIN_PATH,
  LAKSHMI_SILVER_COIN_PATH,
  SIGNATURE_COLLECTION_PATH,
  SILVER_COINS_AND_BARS_PATH,
} from "@/lib/bilva-collection-routes";
import type { GoldCollectionProduct } from "@/components/bilva/gold-collection/gold-collection-products";

export type SignatureFeaturedPiece = {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  price: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
};

export type SignatureStackPiece = SignatureFeaturedPiece & {
  cardTone: "cream" | "sage";
};

export const SIGNATURE_FEATURED: SignatureFeaturedPiece = {
  id: "heritage-gold-coin",
  badge: "01 / SIGNATURE",
  title: "The Heritage Gold Coin",
  subtitle: "24K (999) · 5 g",
  price: "₹62,250",
  href: LAKSHMI_GOLD_COIN_PATH,
  imageSrc: "/images/bilva/signature-heritage-gold-tree-2x.webp",
  imageAlt: "The Heritage Gold Coin 24K (999) 5g with Tree of Life",
};

export const SIGNATURE_STACK: readonly SignatureStackPiece[] = [
  {
    id: "first-gold-coin",
    badge: "02 / SIGNATURE",
    title: "The First Gold Coin",
    subtitle: "24K (999) · 0.5 g",
    price: "₹6,225",
    href: LAKSHMI_GOLD_COIN_PATH,
    imageSrc: "/images/bilva/signature-first-gold-coin-2x.webp",
    imageAlt: "The First Gold Coin 24K (999) 0.5g",
    cardTone: "cream",
  },
  {
    id: "silver-keepsake-coin",
    badge: "03 / SIGNATURE",
    title: "Silver Keepsake Coin",
    subtitle: "Silver 999 · 10 g",
    price: "₹1,650",
    href: LAKSHMI_SILVER_COIN_PATH,
    imageSrc: "/images/bilva/signature-silver-peacock-coin-2x.webp",
    imageAlt: "Silver Keepsake Coin 999 10g with Peacock Motif",
    cardTone: "sage",
  },
  {
    id: "celebration-gift-set",
    badge: "04 / SIGNATURE",
    title: "The Celebration Gift Set",
    subtitle: "Curated gift set",
    price: "₹15,900",
    href: GIFTING_CATALOGUE_PATH,
    imageSrc: "/images/bilva/signature-celebration-gift-set-2x.webp",
    imageAlt: "The Celebration Gift Set in Emerald Presentation Box",
    cardTone: "cream",
  },
];

export const SIGNATURE_SECTION = {
  eyebrow: "DESIGNED TO BE TREASURED",
  headline: "The Bilva Signature Collection",
  subcopy: "Distinctive pieces for the moments that matter.",
  exploreAllHref: SIGNATURE_COLLECTION_PATH,
  exploreAllLabel: "Explore all pieces",
} as const;

export const SIGNATURE_HERO = {
  breadcrumbCurrent: "Signature Collection",
  eyebrow: "DESIGNED TO BE TREASURED",
  title: "The Bilva Signature Collection",
  description:
    "Distinctive pieces for the moments that matter — gold, silver and curated gift sets chosen for lasting meaning.",
  primaryCta: "Explore signature pieces",
  secondaryCta: "Browse by metal",
  trustLabels: ["Signature designs", "Clear product details", "Heritage of trust"] as const,
  heroImageSrc: "/images/bilva/signature-heritage-gold-tree-2x.webp",
  heroImageAlt: "The Heritage Gold Coin with Tree of Life motif",
} as const;

export const SIGNATURE_BROWSE = {
  title: "Browse the signature collection",
  imageSrc: "/images/bilva/signature-celebration-gift-set-2x.webp",
  imageAlt: "Bilva signature gift set presentation",
  chips: [
    { label: "Gold coins", href: `${SIGNATURE_COLLECTION_PATH}#collection` },
    { label: "Silver coins", href: `${SIGNATURE_COLLECTION_PATH}#collection` },
    { label: "Gift sets", href: `${SIGNATURE_COLLECTION_PATH}#collection` },
    { label: "Under 1 g", href: `${SIGNATURE_COLLECTION_PATH}#collection` },
    { label: "All signature", href: `${SIGNATURE_COLLECTION_PATH}#collection` },
  ],
} as const;

/** Full listing catalogue for /signature-collection. */
export const SIGNATURE_CATALOGUE_PRODUCTS: GoldCollectionProduct[] = [
  {
    id: "heritage-gold-coin",
    title: "The Heritage Gold Coin",
    subtitle: "24K (999) · 5 g",
    price: "₹62,250",
    image: "/images/bilva/signature-heritage-gold-tree-2x.webp",
    alt: "The Heritage Gold Coin with Tree of Life",
    href: LAKSHMI_GOLD_COIN_PATH,
    badge: "Signature",
  },
  {
    id: "first-gold-coin",
    title: "The First Gold Coin",
    subtitle: "24K (999) · 0.5 g",
    price: "₹6,225",
    image: "/images/bilva/signature-first-gold-coin-2x.webp",
    alt: "The First Gold Coin 0.5 g",
    href: LAKSHMI_GOLD_COIN_PATH,
    badge: "Signature",
  },
  {
    id: "silver-keepsake-coin",
    title: "Silver Keepsake Coin",
    subtitle: "Silver 999 · 10 g",
    price: "₹1,650",
    image: "/images/bilva/signature-silver-peacock-coin-2x.webp",
    alt: "Silver Keepsake Coin with Peacock Motif",
    href: LAKSHMI_SILVER_COIN_PATH,
    badge: "Signature",
  },
  {
    id: "celebration-gift-set",
    title: "The Celebration Gift Set",
    subtitle: "Curated gift set",
    price: "₹15,900",
    image: "/images/bilva/signature-celebration-gift-set-2x.webp",
    alt: "The Celebration Gift Set",
    href: GIFTING_CATALOGUE_PATH,
    badge: "Gift set",
  },
  {
    id: "bilwa-leaf-gold-coin",
    title: "Bilva Leaf Gold Coin",
    subtitle: "24K (999) · 1 g",
    price: "₹12,450",
    image: "/images/bilva/bestseller-gold-coin-clean.webp",
    alt: "Bilva Leaf Gold Coin 1 g",
    href: LAKSHMI_GOLD_COIN_PATH,
  },
  {
    id: "sacred-motif-gold",
    title: "Sacred Motif Gold Coin",
    subtitle: "24K (999) · 10 g",
    price: "₹1,24,500",
    image: "/images/bilva/signature-first-gold-coin.webp",
    alt: "Sacred Motif Gold Coin 10 g",
    href: LAKSHMI_GOLD_COIN_PATH,
  },
  {
    id: "classic-gold-bar",
    title: "Classic Gold Bar",
    subtitle: "24K (999) · 2 g",
    price: "₹24,900",
    image: "/images/bilva/bestseller-gold-bar-master.webp",
    alt: "Classic Gold Bar 2 g",
    href: GOLD_COINS_AND_BARS_PATH,
  },
  {
    id: "lotus-silver-coin",
    title: "Lotus Silver Coin",
    subtitle: "Silver 999 · 20 g",
    price: "₹3,200",
    image: "/images/bilva/bestseller-silver-coin-clean.webp",
    alt: "Lotus Silver Coin 20 g",
    href: SILVER_COINS_AND_BARS_PATH,
  },
  {
    id: "artisan-gold-bar",
    title: "Artisan Gold Bar",
    subtitle: "24K (999) · 5 g",
    price: "₹62,250",
    image: "/images/bilva/bestseller-gold-bar.webp",
    alt: "Artisan Gold Bar 5 g",
    href: GOLD_COINS_AND_BARS_PATH,
  },
  {
    id: "lakshmi-silver-coin",
    title: "Lakshmi Silver Coin",
    subtitle: "Silver 999 · 50 g",
    price: "₹7,800",
    image: "/images/bilva/bestseller-silver-coin-master.webp",
    alt: "Lakshmi Silver Coin 50 g",
    href: LAKSHMI_SILVER_COIN_PATH,
  },
  {
    id: "small-beginnings-coin",
    title: "Small Beginnings Coin",
    subtitle: "24K (999) · 0.5 g",
    price: "₹6,225",
    image: "/images/bilva/bestseller-gold-denominations-master.webp",
    alt: "Small Beginnings Gold Coin 0.5 g",
    href: LAKSHMI_GOLD_COIN_PATH,
  },
  {
    id: "heritage-gift-set",
    title: "Heritage Gift Presentation",
    subtitle: "Gold coin with signature box",
    price: "₹68,500",
    image: "/images/bilva/brand/category-gifting.png",
    alt: "Heritage gift presentation set",
    href: GIFTING_CATALOGUE_PATH,
    badge: "Gift set",
  },
];
