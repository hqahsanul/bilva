import { CORPORATE_GIFTING_PATH, GIFTING_CATALOGUE_PATH } from "@/lib/bilva-collection-routes";

export type GiftingOccasionId =
  | "weddings"
  | "festivals"
  | "milestones"
  | "blessings"
  | "corporate";

export type GiftingOccasion = {
  id: GiftingOccasionId;
  label: string;
  imageSrc: string;
  imageAlt: string;
  description: string;
  ctaHref: string;
  ctaLabel: string;
  /** Maps to icon renderer in the section component. */
  icon: GiftingOccasionId;
};

function occasionCatalogueHref(id: GiftingOccasionId): string {
  if (id === "corporate") return CORPORATE_GIFTING_PATH;
  const occasionParam = id === "weddings" ? "wedding" : id;
  return `${GIFTING_CATALOGUE_PATH}?occasion=${occasionParam}#collection`;
}

export const GIFTING_OCCASIONS: readonly GiftingOccasion[] = [
  {
    id: "weddings",
    label: "Weddings",
    imageSrc: "/images/bilva/brand/category-gifting.png",
    imageAlt: "Bilva luxury wedding gift set with gold coin and ribboned presentation box",
    description: "Explore meaningful keepsakes and gifts for a new beginning.",
    ctaHref: occasionCatalogueHref("weddings"),
    ctaLabel: "View wedding gifts",
    icon: "weddings",
  },
  {
    id: "festivals",
    label: "Festivals",
    imageSrc: "/images/bilva/brand/hero-rudraksh-gift.png",
    imageAlt: "Bilva festive gifting with gold bar and rudraksha bracelet",
    description: "Celebrate traditions with coins and gifts made for the season.",
    ctaHref: occasionCatalogueHref("festivals"),
    ctaLabel: "View festival gifts",
    icon: "festivals",
  },
  {
    id: "milestones",
    label: "Milestones",
    imageSrc: "/images/bilva/brand/hero-gold-bars.png",
    imageAlt: "Bilva milestone gifting — gold bars in a velvet presentation case",
    description: "Mark achievements with pieces worth keeping for years to come.",
    ctaHref: occasionCatalogueHref("milestones"),
    ctaLabel: "View milestone gifts",
    icon: "milestones",
  },
  {
    id: "blessings",
    label: "Blessings",
    imageSrc: "/images/bilva/brand/category-rudraksh.png",
    imageAlt: "Bilva blessing and devotional gifting with sacred rudraksha",
    description: "Offer blessings with thoughtfully chosen precious pieces.",
    ctaHref: occasionCatalogueHref("blessings"),
    ctaLabel: "View blessing gifts",
    icon: "blessings",
  },
  {
    id: "corporate",
    label: "Corporate",
    imageSrc: "/images/bilva/brand/category-gold-silver.png",
    imageAlt: "Bilva corporate gifting sets with engraved coins and premium packaging",
    description: "Elevate professional relationships with refined presentation sets.",
    ctaHref: occasionCatalogueHref("corporate"),
    ctaLabel: "View corporate gifts",
    icon: "corporate",
  },
];