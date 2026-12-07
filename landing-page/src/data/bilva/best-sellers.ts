import {
  BEST_SELLERS_PATH,
  FIVE_MUKHI_RUDRAKSHA_PATH,
  GOLD_COINS_AND_BARS_PATH,
  LAKSHMI_GOLD_COIN_PATH,
  LAKSHMI_SILVER_COIN_PATH,
  RUDRAKSH_COLLECTION_PATH,
  SILVER_COINS_AND_BARS_PATH,
} from "@/lib/bilva-collection-routes";
import type { GoldCollectionProduct } from "@/components/bilva/gold-collection/gold-collection-products";

export type BestSellerProduct = {
  id: string;
  title: string;
  subtitle: string;
  price: string;
  numericPrice: number;
  imageSrc: string;
  imageAlt: string;
  href: string;
};

/** Homepage best-sellers strip — illustrative catalogue samples. */
export const BEST_SELLER_PRODUCTS: readonly BestSellerProduct[] = [
  {
    id: "heritage-gold-coin",
    title: "Heritage Gold Coin",
    subtitle: "24K (999) · 5 g",
    price: "₹62,250",
    numericPrice: 62250,
    imageSrc: "/images/bilva/bestseller-gold-coin-master.webp",
    imageAlt: "Heritage Gold Coin 24K (999) 5g on Travertine Pedestal",
    href: LAKSHMI_GOLD_COIN_PATH,
  },
  {
    id: "silver-keepsake-coin",
    title: "Silver Keepsake Coin",
    subtitle: "Silver 999 · 10 g",
    price: "₹1,650",
    numericPrice: 1650,
    imageSrc: "/images/bilva/bestseller-silver-coin-master.webp",
    imageAlt: "Silver Keepsake Coin 999 10g with Lotus Motif",
    href: LAKSHMI_SILVER_COIN_PATH,
  },
  {
    id: "bilwa-gold-bar",
    title: "Bilva Gold Bar",
    subtitle: "24K (999) · 2 g",
    price: "₹24,900",
    numericPrice: 24900,
    imageSrc: "/images/bilva/bestseller-gold-bar-master.webp",
    imageAlt: "Bilva Gold Bar 24K 2g Cast Ingot on Travertine Pedestal",
    href: GOLD_COINS_AND_BARS_PATH,
  },
  {
    id: "rudraksh-bracelet",
    title: "Rudraksh Bracelet",
    subtitle: "Natural rudraksh",
    price: "₹2,450",
    numericPrice: 2450,
    imageSrc: "/images/bilva/bestseller-rudraksh-bracelet-master.webp",
    imageAlt: "Natural Rudraksh Bracelet with 24K Gold Plated Bilva Bead",
    href: FIVE_MUKHI_RUDRAKSHA_PATH,
  },
];

export const BEST_SELLERS_HERO = {
  breadcrumbCurrent: "Best Sellers",
  eyebrow: "CUSTOMER FAVOURITES",
  title: "Best Sellers",
  description:
    "Treasured choices from our retail collections — gold, silver and rudraksh pieces customers return to.",
  primaryCta: "Explore best sellers",
  secondaryCta: "Browse by category",
  trustLabels: ["Customer favourites", "Clear product details", "Heritage of trust"] as const,
  heroImageSrc: "/images/bilva/bestseller-gold-coin-master.webp",
  heroImageAlt: "Heritage gold coin from Bilva best sellers",
} as const;

export const BEST_SELLERS_BROWSE = {
  title: "Browse favourites your way",
  imageSrc: "/images/bilva/bestseller-gold-bar-master.webp",
  imageAlt: "Bilva gold bar and favourites from the best sellers collection",
  chips: [
    { label: "Gold favourites", href: `${BEST_SELLERS_PATH}#collection` },
    { label: "Silver favourites", href: `${BEST_SELLERS_PATH}#collection` },
    { label: "Rudraksh", href: `${BEST_SELLERS_PATH}#collection` },
    { label: "Under ₹5,000", href: `${BEST_SELLERS_PATH}#collection` },
    { label: "Gift ready", href: `${BEST_SELLERS_PATH}#collection` },
  ],
} as const;

/** Full listing catalogue for /best-sellers (discover grid). */
export const BEST_SELLERS_CATALOGUE_PRODUCTS: GoldCollectionProduct[] = [
  {
    id: "heritage-gold-coin",
    title: "Heritage Gold Coin",
    subtitle: "24K (999) · 5 g",
    price: "₹62,250",
    image: "/images/bilva/bestseller-gold-coin-master.webp",
    alt: "Heritage Gold Coin 24K (999) 5g",
    href: LAKSHMI_GOLD_COIN_PATH,
    badge: "Best seller",
  },
  {
    id: "silver-keepsake-coin",
    title: "Silver Keepsake Coin",
    subtitle: "Silver 999 · 10 g",
    price: "₹1,650",
    image: "/images/bilva/bestseller-silver-coin-master.webp",
    alt: "Silver Keepsake Coin 999 10g",
    href: LAKSHMI_SILVER_COIN_PATH,
    badge: "Best seller",
  },
  {
    id: "bilwa-gold-bar",
    title: "Bilva Gold Bar",
    subtitle: "24K (999) · 2 g",
    price: "₹24,900",
    image: "/images/bilva/bestseller-gold-bar-master.webp",
    alt: "Bilva Gold Bar 24K 2g",
    href: GOLD_COINS_AND_BARS_PATH,
    badge: "Best seller",
  },
  {
    id: "rudraksh-bracelet",
    title: "Rudraksh Bracelet",
    subtitle: "Natural rudraksh",
    price: "₹2,450",
    image: "/images/bilva/bestseller-rudraksh-bracelet-master.webp",
    alt: "Natural Rudraksh Bracelet",
    href: FIVE_MUKHI_RUDRAKSHA_PATH,
    badge: "Best seller",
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
    id: "small-beginnings-coin",
    title: "Small Beginnings Coin",
    subtitle: "24K (999) · 0.5 g",
    price: "₹6,225",
    image: "/images/bilva/bestseller-gold-denominations-master.webp",
    alt: "Small Beginnings Gold Coin 0.5 g",
    href: LAKSHMI_GOLD_COIN_PATH,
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
    id: "silver-lotus-coin",
    title: "Lotus Silver Coin",
    subtitle: "Silver 999 · 20 g",
    price: "₹3,200",
    image: "/images/bilva/bestseller-silver-coin-clean.webp",
    alt: "Lotus Silver Coin 20 g",
    href: SILVER_COINS_AND_BARS_PATH,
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
    id: "five-mukhi-bead",
    title: "5 Mukhi Rudraksh Bead",
    subtitle: "Natural bead · 18 mm",
    price: "₹650",
    image: "/images/bilva/bestseller-rudraksh-bracelet-master.webp",
    alt: "5 Mukhi Rudraksh bead",
    href: FIVE_MUKHI_RUDRAKSHA_PATH,
  },
  {
    id: "rudraksh-mala",
    title: "Rudraksh Mala",
    subtitle: "5 Mukhi · 108 beads",
    price: "₹2,950",
    image: "/images/bilva/collection-rudraksh-raw.webp",
    alt: "Rudraksh mala with 108 beads",
    href: RUDRAKSH_COLLECTION_PATH,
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
];
