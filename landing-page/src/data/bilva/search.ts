import {
  GOLD_COINS_AND_BARS_PATH,
  GIFTING_PATH,
  LAKSHMI_GOLD_COIN_PATH,
  RUDRAKSH_COLLECTION_PATH,
  SILVER_COINS_AND_BARS_PATH,
} from "@/lib/bilva-collection-routes";

export const SEARCH_SUGGESTIONS = [
  "1 g gold coin",
  "5 g gold coin",
  "Silver bars",
  "Rudraksh",
  "Gold bars",
  "Gemstone gifts",
] as const;

export const SEARCH_CATEGORIES = [
  { label: "Gold Coins", href: GOLD_COINS_AND_BARS_PATH },
  { label: "Gold Bars", href: GOLD_COINS_AND_BARS_PATH },
  { label: "Gifting", href: GIFTING_PATH },
  { label: "Silver Coins", href: SILVER_COINS_AND_BARS_PATH },
  { label: "Rudraksh", href: RUDRAKSH_COLLECTION_PATH },
] as const;

export const SEARCH_PREVIEW_PRODUCTS = [
  {
    id: "search-preview-gold-coin-1g",
    title: "Gold Coin – 1g",
    subtitle: "24K (999) · 1 g",
    price: "₹12,450",
    href: LAKSHMI_GOLD_COIN_PATH,
    image: "/images/bilva/how-it-works-coin.png",
    alt: "Bilva 1g gold coin on travertine pedestal",
  },
  {
    id: "search-preview-artisan-gold-bar",
    title: "Artisan Gold Bar",
    subtitle: "24K (999) · 5 g",
    price: "₹62,250",
    href: GOLD_COINS_AND_BARS_PATH,
    image: "/images/bilva/bestseller-gold-bar.webp",
    alt: "Artisan Gold Bar 5 g",
  },
] as const;

export const SEARCH_DEFAULT_QUERY_LABEL = "gold coin";
