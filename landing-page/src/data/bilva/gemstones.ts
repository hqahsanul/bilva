export { GEMSTONES_PATH } from "@/lib/bilva-collection-routes";

export type GemstoneGuideLink = {
  id: string;
  label: string;
  href: string;
  icon: "colour" | "stone" | "cut" | "guide";
};

export type GemstoneBrowseChip = {
  label: string;
  href: string;
};

export type GemstoneProduct = {
  id: string;
  title: string;
  subtitle: string;
  price: string;
  image: string;
  alt: string;
  badge?: string;
};

export const GEMSTONES_HERO = {
  breadcrumbCurrent: "Gemstones",
  eyebrow: "THE VEDIC GEMSTONE COLLECTION",
  title: "Gemstones, chosen with care",
  description:
    "Emerald, ruby, sapphire and more — selected for colour, character and everyday significance.",
  primaryCta: "Explore gemstones",
  secondaryCta: "How to choose",
  trustLabels: ["Natural stones", "Clear stone details", "Heritage of trust"] as const,
  heroImageSrc: "/images/bilva/collection-gemstones-raw.webp",
  heroImageAlt: "Faceted emerald, ruby and sapphire resting on textured stone",
} as const;

export const GEMSTONES_GUIDE = {
  title: "CHOOSING GEMSTONES",
  links: [
    { id: "colour", label: "Understand colour", href: "#understand-colour", icon: "colour" },
    { id: "stone", label: "Know the stone", href: "#know-the-stone", icon: "stone" },
    { id: "cut", label: "Explore cut & shape", href: "#cut-and-shape", icon: "cut" },
    { id: "guide", label: "Gemstone guide", href: "#gemstone-guide", icon: "guide" },
  ] satisfies readonly GemstoneGuideLink[],
} as const;

export const GEMSTONES_BROWSE = {
  title: "Find your gemstone",
  imageSrc: "/images/bilva/banner-exact-gemstones-2x.jpg",
  imageAlt: "Polished gemstones arranged for selection",
  chips: [
    { label: "Emerald", href: "#collection" },
    { label: "Ruby", href: "#collection" },
    { label: "Blue Sapphire", href: "#collection" },
    { label: "Yellow Sapphire", href: "#collection" },
    { label: "All gemstones", href: "#collection" },
  ] satisfies readonly GemstoneBrowseChip[],
} as const;

const GEM_IMG = "/images/bilva/collection-gemstones-raw.webp";
const GEM_BANNER = "/images/bilva/banner-exact-gemstones-2x.jpg";

export const GEMSTONE_PRODUCTS: readonly GemstoneProduct[] = [
  {
    id: "emerald-oval",
    title: "Natural Emerald",
    subtitle: "Oval · 3.2 ct",
    price: "₹48,500",
    image: GEM_IMG,
    alt: "Faceted natural emerald gemstone",
    badge: "Emerald",
  },
  {
    id: "ruby-cushion",
    title: "Natural Ruby",
    subtitle: "Cushion · 2.8 ct",
    price: "₹62,000",
    image: GEM_BANNER,
    alt: "Faceted natural ruby gemstone",
    badge: "Ruby",
  },
  {
    id: "blue-sapphire-oval",
    title: "Blue Sapphire",
    subtitle: "Oval · 4.1 ct",
    price: "₹74,500",
    image: GEM_IMG,
    alt: "Faceted blue sapphire gemstone",
    badge: "Sapphire",
  },
  {
    id: "yellow-sapphire-octagon",
    title: "Yellow Sapphire",
    subtitle: "Octagon · 3.6 ct",
    price: "₹39,800",
    image: GEM_BANNER,
    alt: "Faceted yellow sapphire gemstone",
  },
  {
    id: "cats-eye-cabochon",
    title: "Cat's Eye",
    subtitle: "Cabochon · 5.0 ct",
    price: "₹28,500",
    image: GEM_IMG,
    alt: "Cat's eye gemstone cabochon",
  },
  {
    id: "hessonite-oval",
    title: "Hessonite",
    subtitle: "Oval · 6.2 ct",
    price: "₹18,900",
    image: GEM_BANNER,
    alt: "Hessonite gemstone",
  },
  {
    id: "emerald-pear",
    title: "Emerald Pear",
    subtitle: "Pear · 2.4 ct",
    price: "₹54,200",
    image: GEM_IMG,
    alt: "Pear-cut emerald gemstone",
    badge: "New",
  },
  {
    id: "ruby-round",
    title: "Ruby Round",
    subtitle: "Round · 1.9 ct",
    price: "₹41,000",
    image: GEM_BANNER,
    alt: "Round-cut ruby gemstone",
  },
];

export const GEMSTONES_ASSURANCE = [
  {
    title: "Clearly described",
    body: "Stone type and colour notes",
    icon: "leaf" as const,
  },
  {
    title: "Clear specifications",
    body: "Cut, shape and carat shown",
    icon: "caliper" as const,
  },
  {
    title: "100+ years",
    body: "Retail heritage",
    icon: "store" as const,
  },
] as const;

export const GEMSTONES_REVIEWS = [
  {
    quote: "[Verified offline customer review goes here]",
    who: "Offline-store review • awaiting approval",
  },
  {
    quote: "[Verified offline customer review goes here]",
    who: "Offline-store review • awaiting approval",
  },
] as const;

export const GEMSTONES_CTA = {
  headline: "Colour,\nbeautifully held.",
  subcopy: "Explore gemstones selected for personal meaning and thoughtful gifting.",
  primaryCta: "Explore gemstones",
  secondaryCta: "Read the guide",
  imageSrc: "/images/bilva/collection-gemstones-raw.webp",
  imageAlt: "Emerald, ruby and sapphire on a light stone surface",
} as const;
