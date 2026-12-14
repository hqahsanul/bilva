import {
  CORPORATE_GIFTING_PATH,
  GEMSTONES_PATH,
  GIFTING_PATH,
  GOLD_COINS_AND_BARS_PATH,
  RUDRAKSH_COLLECTION_PATH,
  SILVER_COINS_AND_BARS_PATH,
} from "@/lib/bilva-collection-routes";

export type CollectionTile = {
  id: string;
  title: string;
  href: string;
  image: string;
  alt: string;
};

export const HOME_COLLECTIONS: readonly CollectionTile[] = [
  {
    id: "gold-coins-and-bars",
    title: "Gold coins & bars",
    href: GOLD_COINS_AND_BARS_PATH,
    image: "/images/bilva/collection-gold-coins-and-bars-raw.webp",
    alt: "Sri Bilva gold coin and gold bar on stone with flowers",
  },
  {
    id: "silver-coins-and-bars",
    title: "Silver coins & bars",
    href: SILVER_COINS_AND_BARS_PATH,
    image: "/images/bilva/collection-silver-coins-and-bars-raw.webp",
    alt: "Sri Bilva silver coins on satin",
  },
  {
    id: "rudraksh",
    title: "Rudraksh",
    href: RUDRAKSH_COLLECTION_PATH,
    image: "/images/bilva/collection-rudraksh-raw.webp",
    alt: "Rudraksha bracelet on stone",
  },
  {
    id: "gemstones",
    title: "Gemstones",
    href: GEMSTONES_PATH,
    image: "/images/bilva/collection-gemstones-raw.webp",
    alt: "Faceted emerald, sapphire, and ruby gemstones on stone",
  },
  {
    id: "corporate-gifting",
    title: "Corporate gifting",
    href: CORPORATE_GIFTING_PATH,
    image: "/images/bilva/collection-corporate-gifting-raw.webp",
    alt: "Boxed silver coin and pen",
  },
  {
    id: "premium-gifting",
    title: "Premium gifting",
    href: GIFTING_PATH,
    image: "/images/bilva/collection-premium-gifting-raw.webp",
    alt: "Gold coin and bar in a presentation box",
  },
];
