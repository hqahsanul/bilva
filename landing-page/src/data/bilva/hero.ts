export type BilvaHeroSlide = {
  id: string;
  number: string;
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  descriptionLine1: string;
  descriptionLine2: string;
  primaryCtaText: string;
  primaryCtaHref: string;
  secondaryCtaText: string;
  secondaryCtaHref: string;
  upNextTitle: string;
  imageSrc: string;
  imageAlt: string;
  /** Vertical gold label on the hero image (admin-managed; empty hides the overlay). */
  seriesTag: string;
};

/** Homepage hero carousel — brand photography from Sri Bilva-eComm. */
export const HERO_SLIDES: readonly BilvaHeroSlide[] = [
  {
    id: "signature-collection",
    number: "01",
    eyebrow: "BILVA SIGNATURE COLLECTION",
    headlineLine1: "More than precious.",
    headlineLine2: "Made meaningful.",
    descriptionLine1: "Gold and silver pieces crafted for gifting,",
    descriptionLine2: "celebrating and keeping.",
    primaryCtaText: "Explore the collection",
    primaryCtaHref: "/gold-silver/gold-coins-and-bars",
    secondaryCtaText: "Our heritage",
    secondaryCtaHref: "/#legacy-trust",
    upNextTitle: "The art of silver",
    imageSrc: "/images/bilva/brand/hero-gold-bars.png",
    imageAlt: "Sri Bilva 999 fine gold bars in a velvet presentation case",
    seriesTag: "SIGNATURE SERIES",
  },
  {
    id: "art-of-silver",
    number: "02",
    eyebrow: "THE ART OF SILVER",
    headlineLine1: "Purity sculpted in",
    headlineLine2: "divine silver.",
    descriptionLine1: "Master-crafted 999 pure silver pieces,",
    descriptionLine2: "idols and keepsakes for timeless blessings.",
    primaryCtaText: "Explore Silver",
    primaryCtaHref: "/gold-silver/silver-coins-and-bars",
    secondaryCtaText: "Our heritage",
    secondaryCtaHref: "/#legacy-trust",
    upNextTitle: "Gifts with meaning",
    imageSrc: "/images/bilva/brand/hero-silver-bars.png",
    imageAlt: "Sri Bilva silver bars nestled in a forest-green presentation case",
    seriesTag: "SILVER EDIT",
  },
  {
    id: "joy-of-giving",
    number: "03",
    eyebrow: "THE JOY OF GIVING",
    headlineLine1: "A precious gift that",
    headlineLine2: "holds its meaning.",
    descriptionLine1: "Thoughtfully boxed coins, bars and rudraksh,",
    descriptionLine2: "crafted for life's celebrated milestones.",
    primaryCtaText: "Explore Gifting",
    primaryCtaHref: "/gifting",
    secondaryCtaText: "Our heritage",
    secondaryCtaHref: "/#legacy-trust",
    upNextTitle: "Signature collection",
    imageSrc: "/images/bilva/brand/hero-rudraksh-gift.png",
    imageAlt: "Sri Bilva gift set with gold bar and rudraksha bracelet",
    seriesTag: "GIFTING COLLECTION",
  },
];
