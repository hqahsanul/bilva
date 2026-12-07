import type {
  BILWA_LANDING_PAGE_KEYS,
  BILWA_LANDING_SECTION_TYPES,
} from "../models/bilwa-landing-section.model.js";
import { NAV_ANNOUNCEMENT_DEFAULT, NAV_MENU_DEFAULT } from "./nav-menu-default.js";

type PageKey = (typeof BILWA_LANDING_PAGE_KEYS)[number];
type SectionType = (typeof BILWA_LANDING_SECTION_TYPES)[number];

export type LandingSectionDefault = {
  pageKey: PageKey;
  sectionKey: string;
  type: SectionType;
  label: string;
  sortOrder: number;
  payload: Record<string, unknown>;
};

const link = (label: string, href: string) => ({ label, href });

export const LANDING_CONTENT_DEFAULTS: LandingSectionDefault[] = [
  {
    pageKey: "global",
    sectionKey: "nav",
    type: "nav",
    label: "Navbar",
    sortOrder: 0,
    payload: {
      brandLabel: "SRI BILVA",
      brandHref: "/",
      announcement: NAV_ANNOUNCEMENT_DEFAULT,
      menu: NAV_MENU_DEFAULT,
    },
  },
  {
    pageKey: "global",
    sectionKey: "footer",
    type: "footer",
    label: "Footer",
    sortOrder: 1,
    payload: {
      preCta: {
        eyebrow: "THE NEXT CHAPTER IS YOURS",
        headline: "Find something worth keeping.",
        subcopy: "Explore thoughtfully chosen precious pieces and meaningful gifts.",
        primary: link("Explore collections", "/gold-silver/gold-coins-and-bars"),
        secondary: link("Talk to us", "/contact"),
        imageSrc: "/images/bilva/brand/hero-gold-bars.png",
        imageAlt: "Bilva gold and silver presentation pieces",
      },
      shopLinks: [
        link("Gold coins & bars", "/gold-silver/gold-coins-and-bars"),
        link("Silver coins & bars", "/gold-silver/silver-coins-and-bars"),
        link("Rudraksh", "/rudraksh"),
        link("Gemstones", "/gemstones"),
        link("Premium gifting", "/gifting"),
        link("Corporate gifting", "/corporate-gifting"),
      ],
      careLinks: [
        link("Contact support", "/contact"),
        link("Track an order", "/my-bilwa"),
        link("Shipping & delivery", "/policies"),
        link("Returns & refunds", "/refund"),
        link("FAQs", "/faq"),
      ],
      accountLinks: [
        link("Sign in", "/login"),
        link("My orders", "/my-bilwa"),
        link("Wishlist", "/wishlist"),
      ],
      aboutLinks: [
        link("Our story", "/#legacy-trust"),
        link("Corporate enquiries", "/corporate-gifting/enquiry"),
      ],
      legalLinks: [
        link("Privacy policy", "/privacy"),
        link("Terms & conditions", "/terms"),
      ],
      newsletterPrompt: "Product stories, new collections and thoughtful inspiration.",
    },
  },

  {
    pageKey: "home",
    sectionKey: "hero",
    type: "hero_carousel",
    label: "Hero carousel",
    sortOrder: 0,
    payload: {
      slides: [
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
      ],
    },
  },
  {
    pageKey: "home",
    sectionKey: "metal-rates",
    type: "metal_rates",
    label: "Metal rates",
    sortOrder: 1,
    payload: {
      eyebrow: "TODAY'S RATES",
      title: "Live metal rates",
      disclaimer: "Indicative rates for reference. Final pricing confirmed at checkout.",
      goldLabel: "24K Gold",
      goldRate: "₹12,450/g",
      silverLabel: "999 Silver",
      silverRate: "₹148/g",
      ctaLabel: "Begin with a smaller piece",
      ctaHref: "/gold-silver/gold-coins-and-bars?weight=1–10 g",
    },
  },
  {
    pageKey: "home",
    sectionKey: "collections",
    type: "collection_tiles",
    label: "Explore collections",
    sortOrder: 2,
    payload: {
      eyebrow: "CURATED WITH INTENTION",
      title: "Explore our collections",
      subtitle: "Precious metals, meaningful treasures, exceptional gifts.",
      viewAllLabel: "View all collections",
      viewAllHref: "/gold-silver/gold-coins-and-bars",
      tiles: [
        {
          id: "gold-coins-and-bars",
          title: "Gold coins & bars",
          href: "/gold-silver/gold-coins-and-bars",
          image: "/images/bilva/brand/category-gold-silver.png",
          alt: "Sri Bilva gold coin and silver bar",
          desktopCol: "lg:col-start-1 lg:col-end-2",
          desktopRow: "lg:row-start-1 lg:row-end-3",
          titleSize: "text-[22px] sm:text-[26px] lg:text-[28px]",
        },
        {
          id: "silver-coins-and-bars",
          title: "Silver coins & bars",
          href: "/gold-silver/silver-coins-and-bars",
          image: "/images/bilva/brand/hero-silver-bars.png",
          alt: "Sri Bilva silver bars",
          desktopCol: "lg:col-start-2 lg:col-end-4",
          desktopRow: "lg:row-start-1 lg:row-end-2",
          titleSize: "text-[18px] sm:text-[21px] lg:text-[23px]",
        },
        {
          id: "rudraksh",
          title: "Rudraksh",
          href: "/rudraksh",
          image: "/images/bilva/brand/category-rudraksh.png",
          alt: "Rudraksha bead",
          desktopCol: "lg:col-start-4 lg:col-end-5",
          desktopRow: "lg:row-start-1 lg:row-end-2",
          titleSize: "text-[18px] sm:text-[21px] lg:text-[23px]",
        },
        {
          id: "gemstones",
          title: "Gemstones",
          href: "/gemstones",
          image: "/images/bilva/brand/category-gemstones.png",
          alt: "Gemstones",
          desktopCol: "lg:col-start-2 lg:col-end-3",
          desktopRow: "lg:row-start-2 lg:row-end-3",
          titleSize: "text-[18px] sm:text-[21px] lg:text-[22px]",
        },
        {
          id: "premium-gifting",
          title: "Premium gifting",
          href: "/gifting",
          image: "/images/bilva/brand/category-gifting.png",
          alt: "Gift box",
          desktopCol: "lg:col-start-3 lg:col-end-5",
          desktopRow: "lg:row-start-2 lg:row-end-4",
          titleSize: "text-[20px] sm:text-[24px] lg:text-[26px]",
        },
        {
          id: "corporate-gifting",
          title: "Corporate gifting",
          href: "/corporate-gifting",
          image: "/images/bilva/brand/hero-gold-bars.png",
          alt: "Corporate gift set",
          desktopCol: "lg:col-start-1 lg:col-end-3",
          desktopRow: "lg:row-start-3 lg:row-end-4",
          titleSize: "text-[20px] sm:text-[24px] lg:text-[26px]",
        },
      ],
    },
  },
  {
    pageKey: "home",
    sectionKey: "best-sellers",
    type: "product_shelf",
    label: "Best sellers",
    sortOrder: 3,
    payload: {
      eyebrow: "CUSTOMER FAVOURITES",
      title: "Best Sellers",
      subtitle: "Treasured choices from our retail collections.",
      viewAllLabel: "View all",
      viewAllHref: "/best-sellers",
      productSkus: [],
    },
  },
  {
    pageKey: "home",
    sectionKey: "signature",
    type: "product_shelf",
    label: "Signature collection",
    sortOrder: 4,
    payload: {
      eyebrow: "DESIGNED TO BE TREASURED",
      title: "The Bilva Signature Collection",
      subtitle: "Distinctive pieces for the moments that matter.",
      viewAllLabel: "Explore all pieces",
      viewAllHref: "/signature-collection",
      productSkus: [],
      featuredSku: null,
    },
  },
  {
    pageKey: "home",
    sectionKey: "legacy",
    type: "legacy_story",
    label: "Legacy / trust",
    sortOrder: 5,
    payload: {
      eyebrow: "A HERITAGE OF TRUST",
      headline: "Crafted with care. Chosen with meaning.",
      body: "From our retail roots to pieces made for life's milestones, Bilva holds purity, presentation and personal service at the centre.",
      imageSrc: "/images/bilva/legacy-story-workshop.png",
      imageAlt: "Bilva craftsmanship",
      caption: "Workshop heritage",
      ctaLabel: "Our story",
      ctaHref: "/#legacy-trust",
      stats: [
        { label: "Years of retail trust", value: "35+" },
        { label: "Families served", value: "10k+" },
        { label: "Certified pieces", value: "Every order" },
      ],
    },
  },
  {
    pageKey: "home",
    sectionKey: "small-denominations",
    type: "small_denominations",
    label: "Small denominations",
    sortOrder: 6,
    payload: {
      eyebrow: "START SMALL",
      title: "Begin with a smaller piece",
      subtitle: "Thoughtful entry weights in gold and silver.",
      imageSrc: "/images/bilva/small-denominations-master.webp",
      backdropSrc: "/images/bilva/small-denominations-backdrop-master.webp",
      ctaLabel: "Explore 1–10 g",
      ctaHref: "/gold-silver/gold-coins-and-bars?weight=1–10 g",
    },
  },
  {
    pageKey: "home",
    sectionKey: "gifting",
    type: "occasion_tabs",
    label: "Gifting occasions",
    sortOrder: 7,
    payload: {
      eyebrow: "GIFTS WITH MEANING",
      title: "Gifting for every occasion",
      exploreLabel: "Explore gifting",
      exploreHref: "/gifting",
      occasions: [
        {
          id: "weddings",
          label: "Weddings",
          imageSrc: "/images/bilva/brand/category-gifting.png",
          imageAlt: "Wedding gift",
          description: "Explore meaningful keepsakes and gifts for a new beginning.",
          ctaHref: "/gifting?occasion=wedding#collection",
          ctaLabel: "View wedding gifts",
        },
        {
          id: "festivals",
          label: "Festivals",
          imageSrc: "/images/bilva/brand/hero-rudraksh-gift.png",
          imageAlt: "Festival gift",
          description: "Celebrate traditions with coins and gifts made for the season.",
          ctaHref: "/gifting?occasion=festivals#collection",
          ctaLabel: "View festival gifts",
        },
        {
          id: "milestones",
          label: "Milestones",
          imageSrc: "/images/bilva/brand/hero-gold-bars.png",
          imageAlt: "Milestone gift",
          description: "Mark achievements with pieces worth keeping for years to come.",
          ctaHref: "/gifting?occasion=milestones#collection",
          ctaLabel: "View milestone gifts",
        },
        {
          id: "blessings",
          label: "Blessings",
          imageSrc: "/images/bilva/brand/category-rudraksh.png",
          imageAlt: "Blessing gift",
          description: "Offer blessings with thoughtfully chosen precious pieces.",
          ctaHref: "/gifting?occasion=blessings#collection",
          ctaLabel: "View blessing gifts",
        },
        {
          id: "corporate",
          label: "Corporate",
          imageSrc: "/images/bilva/brand/category-gold-silver.png",
          imageAlt: "Corporate gift",
          description: "Elevate professional relationships with refined presentation sets.",
          ctaHref: "/corporate-gifting",
          ctaLabel: "View corporate gifts",
        },
      ],
    },
  },
  {
    pageKey: "home",
    sectionKey: "how-it-works",
    type: "how_it_works",
    label: "How it works",
    sortOrder: 8,
    payload: {
      eyebrow: "SIMPLE BY DESIGN",
      title: "How Bilva works",
      imageSrc: "/images/bilva/brand/gold-bar-front-back.jpeg",
      ctaLabel: "Explore products",
      ctaHref: "/gold-silver/gold-coins-and-bars",
      steps: [
        {
          id: "01",
          num: "01",
          title: "Explore with confidence",
          description: "Discover weight, purity and product details.",
        },
        {
          id: "02",
          num: "02",
          title: "Review your price",
          description: "See the price breakdown before checkout.",
        },
        {
          id: "03",
          num: "03",
          title: "Place your order",
          description: "Review your details and complete payment.",
        },
        {
          id: "04",
          num: "04",
          title: "Follow your purchase",
          description: "Track order status and access documents in your account.",
        },
      ],
      trustPoints: [
        { lines: ["Clear product", "specifications"] },
        { lines: ["Transparent", "checkout summary"] },
        { lines: ["Order updates", "and documents"] },
      ],
    },
  },
  {
    pageKey: "home",
    sectionKey: "confidence",
    type: "confidence",
    label: "Confidence details",
    sortOrder: 9,
    payload: {
      eyebrow: "The confidence to choose",
      title: "Confidence is in the details.",
      lede: "The information you deserve before you choose something precious.",
      imageSrc: "/images/bilva/brand/category-gold-silver.png",
      imageAlt: "Sri Bilva gold coin and silver bar",
      imageTag: "See what matters before you buy",
      details: [
        {
          id: "know",
          num: "01",
          title: "Know your piece",
          body: "Purity and weight are clearly shown for every coin, bar, gemstone or rudraksh.",
        },
        {
          id: "total",
          num: "02",
          title: "Understand your total",
          body: "See a clear price breakdown before you place your order.",
        },
        {
          id: "records",
          num: "03",
          title: "Keep your records",
          body: "Your order details and documents are available in your account.",
        },
      ],
      reviews: [
        {
          quote:
            "The piece felt exactly as promised — elegant, genuine and beautifully presented.",
          who: "Ananya R. · Collector",
        },
        {
          quote:
            "Pricing was clear, and the experience felt dependable from enquiry to delivery.",
          who: "Karthik M. · Family Purchase",
        },
        {
          quote: "A meaningful gift, presented with care and backed by trust.",
          who: "Meera S. · Gift Buyer",
        },
      ],
    },
  },
];

function chrome(
  pageKey: PageKey,
  sectionKey: string,
  label: string,
  sortOrder: number,
  payload: Record<string, unknown>,
): LandingSectionDefault {
  return { pageKey, sectionKey, type: "list_page_chrome", label, sortOrder, payload };
}

function rich(
  pageKey: PageKey,
  sectionKey: string,
  label: string,
  sortOrder: number,
  payload: Record<string, unknown>,
): LandingSectionDefault {
  return { pageKey, sectionKey, type: "rich_page", label, sortOrder, payload };
}

function shelf(
  pageKey: PageKey,
  sectionKey: string,
  label: string,
  sortOrder: number,
  payload: Record<string, unknown>,
): LandingSectionDefault {
  return { pageKey, sectionKey, type: "product_shelf", label, sortOrder, payload };
}

function pdp(
  pageKey: PageKey,
  label: string,
  payload: Record<string, unknown>,
): LandingSectionDefault {
  return {
    pageKey,
    sectionKey: "chrome",
    type: "pdp_chrome",
    label,
    sortOrder: 0,
    payload,
  };
}

LANDING_CONTENT_DEFAULTS.push(
  chrome("gifting", "chrome", "Gifting list chrome", 0, {
    eyebrow: "GIFTS WITH MEANING",
    title: "Premium gifting",
    subtitle: "Thoughtfully boxed coins and keepsakes for life's milestones.",
    heroImageSrc: "/images/bilva/brand/category-gifting.png",
    heroImageAlt: "Premium gifting",
  }),
  shelf("gifting", "featured", "Gifting featured products", 1, {
    title: "Featured gifts",
    productSkus: [],
  }),
  chrome("corporate-gifting", "chrome", "Corporate list chrome", 0, {
    eyebrow: "CORPORATE",
    title: "Corporate gifting",
    subtitle: "Refined presentation sets for professional relationships.",
    heroImageSrc: "/images/bilva/brand/hero-gold-bars.png",
    heroImageAlt: "Corporate gifting",
  }),
  shelf("corporate-gifting", "featured", "Corporate featured products", 1, {
    title: "Featured sets",
    productSkus: [],
  }),
  chrome("gold-coins-and-bars", "chrome", "Gold collection chrome", 0, {
    title: "Gold coins & bars",
    subtitle: "Find your piece by weight, purity and design.",
    heroImageSrc: "/images/bilva/brand/hero-gold-bars.png",
  }),
  shelf("gold-coins-and-bars", "featured", "Gold featured products", 1, {
    title: "Featured gold",
    productSkus: [],
  }),
  chrome("silver-coins-and-bars", "chrome", "Silver collection chrome", 0, {
    title: "Silver coins & bars",
    subtitle: "999 fine silver coins, bars and gift sets.",
    heroImageSrc: "/images/bilva/brand/hero-silver-bars.png",
  }),
  shelf("silver-coins-and-bars", "featured", "Silver featured products", 1, {
    title: "Featured silver",
    productSkus: [],
  }),
  chrome("rudraksh", "chrome", "Rudraksh chrome", 0, {
    title: "Rudraksh",
    subtitle: "Sacred beads chosen with care.",
    heroImageSrc: "/images/bilva/brand/category-rudraksh.png",
  }),
  shelf("rudraksh", "featured", "Rudraksh featured", 1, { title: "Featured", productSkus: [] }),
  chrome("gemstones", "chrome", "Gemstones chrome", 0, {
    title: "Gemstones",
    subtitle: "Vedic gemstones with clear specifications.",
    heroImageSrc: "/images/bilva/brand/category-gemstones.png",
  }),
  shelf("gemstones", "featured", "Gemstones featured", 1, { title: "Featured", productSkus: [] }),
  chrome("signature-collection", "chrome", "Signature chrome", 0, {
    eyebrow: "DESIGNED TO BE TREASURED",
    title: "The Bilva Signature Collection",
    subtitle: "Distinctive pieces for the moments that matter.",
    heroImageSrc: "/images/bilva/signature-heritage-gold-tree-2x.webp",
  }),
  shelf("signature-collection", "shelf", "Signature products", 1, {
    title: "Signature pieces",
    productSkus: [],
  }),
  chrome("best-sellers", "chrome", "Best sellers chrome", 0, {
    eyebrow: "CUSTOMER FAVOURITES",
    title: "Best Sellers",
    subtitle: "Treasured choices from our retail collections.",
    heroImageSrc: "/images/bilva/bestseller-gold-coin-master.webp",
  }),
  shelf("best-sellers", "shelf", "Best seller products", 1, {
    title: "Best sellers",
    productSkus: [],
  }),
  chrome("search", "chrome", "Search chrome", 0, {
    title: "Search",
    subtitle: "Find something worth keeping.",
  }),
  chrome("search-discover", "chrome", "Search discover chrome", 0, {
    title: "Find something worth keeping.",
    defaultQuery: "gold coin",
    heroImageSrc: "/images/bilva/lakshmi-gold/hero-scene.png",
  }),
  rich("contact", "body", "Contact page", 0, {
    title: "Contact us",
    subtitle: "We are here to help with product questions and orders.",
    blocks: [{ heading: "Support", body: "Reach us via the form or email support@bilwa.example." }],
  }),
  rich("faq", "body", "FAQ page", 0, {
    title: "Frequently asked questions",
    blocks: [
      { heading: "How is pricing calculated?", body: "Live-rate or fixed pricing is shown clearly before checkout." },
      { heading: "Do you provide certificates?", body: "Relevant documentation is available with eligible products." },
    ],
  }),
  rich("policies", "body", "Policies", 0, {
    title: "Policies",
    blocks: [{ heading: "Overview", body: "Shipping, authenticity and pricing policies." }],
  }),
  rich("privacy", "body", "Privacy", 0, {
    title: "Privacy policy",
    blocks: [{ heading: "Your data", body: "We protect personal information used for orders and accounts." }],
  }),
  rich("terms", "body", "Terms", 0, {
    title: "Terms & conditions",
    blocks: [{ heading: "Agreement", body: "By using Bilva you agree to these terms." }],
  }),
  rich("refund", "body", "Refunds", 0, {
    title: "Returns & refunds",
    blocks: [{ heading: "Policy", body: "Eligible returns follow our refund guidelines." }],
  }),
  rich("make-it-personal", "body", "Make it personal", 0, {
    title: "Make it personal",
    subtitle: "Customise presentation for someone special.",
    heroImageSrc: "/images/bilva/brand/category-gifting.png",
  }),
  pdp("pdp-lakshmi-gold", "Lakshmi gold PDP chrome", {
    relatedTitle: "You may also like",
    relatedSkus: [],
  }),
  pdp("pdp-lakshmi-silver", "Lakshmi silver PDP chrome", {
    relatedTitle: "You may also like",
    relatedSkus: [],
  }),
  pdp("pdp-five-mukhi", "Five mukhi PDP chrome", {
    relatedTitle: "You may also like",
    relatedSkus: [],
  }),
);
