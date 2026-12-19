import { LAKSHMI_GOLD_COIN_DATA } from "./lakshmi-gold-coin";
import { LAKSHMI_SILVER_COIN_DATA } from "./lakshmi-silver-coin";
import { FIVE_MUKHI_DATA } from "./five-mukhi-rudraksha";
import { CORPORATE_GIFTING_DATA } from "./corporate-gifting";
import { FAQ_ITEMS } from "./faq";
import type { CatalogProductCard } from "@/lib/bilva-landing-content";
import { productDesignFamily } from "@/lib/bilva-product-design";
import * as paths from "@/lib/bilva-collection-routes";

export const productDesigns = {
  gold: {
    label: "Gold",
    href: paths.GOLD_COINS_AND_BARS_PATH,
    headline: "A legacy,\nheld in gold.",
    heading: "Your selection",
    docs: "Authenticity, documented.",
    faq: "product-purity",
  },
  silver: {
    label: "Silver",
    href: paths.SILVER_COINS_AND_BARS_PATH,
    headline: "Silver, made\nunforgettable.",
    heading: "Your selection",
    docs: "Authenticity, documented.",
    faq: "product-purity",
  },
  rudraksh: {
    label: "Rudraksh",
    href: paths.RUDRAKSH_COLLECTION_PATH,
    headline: "A quiet\nconnection to\nthe sacred.",
    heading: "Select and Purchase",
    docs: "Origin and authenticity.",
    faq: "product-certificate",
  },
  coloured: {
    label: "Coloured stones",
    href: paths.GEMSTONES_PATH,
    headline: "Colour, with\ncharacter.",
    heading: "Choose your stone",
    docs: "Authenticity, documented.",
    faq: "product-certificate",
  },
  gemstones: {
    label: "Gemstones",
    href: paths.GEMSTONES_PATH,
    headline: "Every stone\nhas a story.",
    heading: "Your gemstone",
    docs: "Gem reports and disclosures.",
    faq: "product-certificate",
  },
  corporate: {
    label: "Corporate gifting",
    href: paths.CORPORATE_GIFTING_PATH,
    headline: "Recognition,\nbeautifully\nexpressed.",
    heading: "Plan your gifts",
    docs: "Quality and documentation.",
    faq: "gift-corporate",
  },
  gifting: {
    label: "Premium gifting",
    href: paths.GIFTING_CATALOGUE_PATH,
    headline: "Meaningful gifts,\nbeautifully\npresented.",
    heading: "Your gift",
    docs: "Quality and documentation.",
    faq: "gift-personal",
  },
  other: {
    label: "Signature collection",
    href: paths.SIGNATURE_COLLECTION_PATH,
    headline: "Precious pieces,\nthoughtfully\nchosen.",
    heading: "Your selection",
    docs: "Product information.",
    faq: "product-certificate",
  },
};

export const sections = {
  gold: {
    documents: ["Purity assay report", "Hallmark / authentication", "Product certificate"],
    reviews: "Stories worth keeping.",
    related: "Consider alongside this piece.",
    faq: "Every question deserves a clear answer.",
  },
  silver: {
    documents: ["Assay report", "Authenticity note", "Product certificate"],
    reviews: "What our customers say.",
    related: "You may also like.",
    faq: "Questions?\nWe’re here to help.",
  },
  rudraksh: {
    documents: ["Microscopy details", "Bead-specific report", "Care guide"],
    reviews: "What our customers say.",
    related: "Related Rudraksha Products.",
    faq: FIVE_MUKHI_DATA.faq.title,
  },
  gemstones: {
    documents: ["Gem identification", "Treatment disclosure", "Stone specifications"],
    reviews: "What our customers say.",
    related: "Related Gemstones.",
    faq: "Questions about this gemstone?",
  },
  coloured: {
    documents: ["Stone identification", "Treatment disclosure", "Stone specifications"],
    reviews: "Trusted by collectors.",
    related: "Related colour stones.",
    faq: "Have a question?",
  },
  corporate: {
    documents: ["Product certificate", "Presentation specification", "Fulfilment terms"],
    reviews: "From our corporate partners.",
    related: "Complement your gifting program.",
    faq: CORPORATE_GIFTING_DATA.faq.title,
  },
  gifting: {
    documents: ["Product certificate", "Presentation details", "Delivery terms"],
    reviews: "What our customers say.",
    related: "More gifting ideas.",
    faq: "Questions about gifting?",
  },
  other: {
    documents: ["Product details", "Care guide", "Delivery terms"],
    reviews: "What our customers say.",
    related: "You may also like.",
    faq: "Have a question?",
  },
};
export function artwork(p: CatalogProductCard) {
  const family = productDesignFamily(p);
  const lakshmi = /lakshmi/i.test(p.title);
  const bar = /\bbar\b/i.test(p.title);
  const pieces = {
    gold:
      lakshmi && p.weightG === 5 && /24|999/.test(p.purity ?? "")
        ? "/images/bilva/lakshmi-gold/hero-scene.png"
        : bar
          ? "/images/bilva/brand/hero-gold-bars.png"
          : "/images/bilva/hero-slide-1-master-2x.webp",
    silver: bar
      ? "/images/bilva/brand/hero-silver-bars.png"
      : LAKSHMI_SILVER_COIN_DATA.hero.imageSrc,
    rudraksh: FIVE_MUKHI_DATA.hero.imageSrc,
    corporate: CORPORATE_GIFTING_DATA.hero.imageSrc,
    gemstones: "/images/bilva/product/sapphire.png",
    coloured: "/images/bilva/product/tourmaline.png",
    gifting: "/images/bilva/gifting-hero.png",
    other: "/images/bilva/hero-slide-1-master-2x.webp",
  };
  return pieces[family];
}
export const rudrakshaCopy = {
  braceletDescription: "Natural Rudraksha beads, strung together in a bracelet for everyday wear.",
  braceletNote:
    "Each bead has its own ridges and contours. For a comfortable fit, measure your wrist and ask our team to confirm the bracelet size before ordering.",
  note: "The natural pattern of each Rudraksha is unique. Ask our team about the size, finish and stringing of your chosen piece.",
  documents: "Documented insight into the bead’s natural characteristics and identity.",
  reviews: [
    "SAMPLE REVIEW — FOR LAYOUT ONLY",
    "SAMPLE REVIEW 02 — FOR LAYOUT ONLY",
    "SAMPLE REVIEW 03 — FOR LAYOUT ONLY",
  ],
};
export function story(p: CatalogProductCard) {
  const family = productDesignFamily(p);
  if (p.description && p.description.length > 60) return p.description;
  if (p.sku === "BLW-HOME-GC")
    return "The Heritage Gold Coin pairs Bilva’s leaf motif with a polished gold finish. A keepsake to mark a family milestone, celebrate a new beginning or pass on to the next generation.";
  if (/lakshmi/i.test(p.title)) {
    if (family === "gold" && /24/i.test(p.purity ?? ""))
      return LAKSHMI_GOLD_COIN_DATA.product.description;
    if (family === "silver") return LAKSHMI_SILVER_COIN_DATA.product.description;
  }
  if (family === "corporate") return CORPORATE_GIFTING_DATA.signatureSection.description;
  if (family === "rudraksh" && /^(five|5) mukhi/i.test(p.title))
    return FIVE_MUKHI_DATA.product.description;
  return p.description || p.subtitle;
}
export function questions(p: CatalogProductCard) {
  const family = productDesignFamily(p);
  if (family === "corporate") return CORPORATE_GIFTING_DATA.faq.items;
  if (family === "rudraksh") return FIVE_MUKHI_DATA.faq.items;
  if (family === "silver" && p.purity && p.finish)
    return [
      { question: "What is the purity of this piece?", answer: p.purity + " silver." },
      { question: "What is the finish?", answer: p.finish + "." },
      {
        question: "Does it come in gift packaging?",
        answer: "Ask our team to confirm the packaging available for this piece before ordering.",
      },
      {
        question: "How do I choose the right weight?",
        answer:
          "Compare the listed weights and prices. Our team can help with other sizes and gift options.",
      },
    ];
  if (family === "coloured" || family === "gemstones")
    return [
      {
        question: "How can I confirm the stone’s characteristics?",
        answer:
          "Request a report for this specific stone to check the cut, weight and identification.",
      },
      {
        question: "Has this stone been treated?",
        answer:
          "Check the treatment disclosure for this stone or ask our team to confirm its status before purchase.",
      },
      {
        question: "Can I request a mounting?",
        answer:
          "Send a mounting enquiry with your preferred setting. Our team will confirm suitability and pricing.",
      },
      {
        question: "How do I care for my gemstone?",
        answer:
          "Store it separately in a soft pouch and ask for cleaning instructions specific to the stone.",
      },
    ];
  const ids = [productDesigns[family].faq, "pricing-breakdown", "order-insured", "return-policy"];
  return ids.flatMap((id) => FAQ_ITEMS.filter((item) => item.id === id));
}
