export type ConfidenceDetailId = "know" | "total" | "records";

export type ConfidenceDetail = {
  id: ConfidenceDetailId;
  num: string;
  title: string;
  body: string;
};

export type ConfidenceReview = {
  quote: string;
  name: string;
  role: string;
  imageSrc: string;
  imageAlt: string;
};

export const CONFIDENCE_DETAILS: readonly ConfidenceDetail[] = [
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
    body: "See a clear price breakdown, with the final amount and any applicable charges, before you place your order.",
  },
  {
    id: "records",
    num: "03",
    title: "Keep your records",
    body: "Your order details and relevant documents are available in your account, whenever you need them.",
  },
];

/** Left column copy for the customer stories carousel. */
export const CONFIDENCE_STORIES = {
  eyebrow: "Customer experiences",
  headline: "Words worth keeping.",
  lede:
    "Real feedback from our customers, across generations — a reflection of the trust, quality and personal service Bilva has been known for as a longstanding family retail business.",
  ctaLabel: "Explore more stories",
  ctaHref: "#customer-experiences",
} as const;

/**
 * Customer stories carousel slides.
 * Portraits are Indian-origin subjects stored under /images/bilva/stories/.
 */
export const CONFIDENCE_REVIEWS: readonly ConfidenceReview[] = [
  {
    quote:
      "The piece felt exactly as promised — elegant, genuine and beautifully presented.",
    name: "Ananya R.",
    role: "Collector",
    imageSrc: "/images/bilva/stories/ananya.jpg",
    imageAlt: "Ananya R., Bilva collector",
  },
  {
    quote:
      "Pricing was clear, and the experience felt dependable from enquiry to delivery.",
    name: "Karthik M.",
    role: "Family Purchase",
    imageSrc: "/images/bilva/stories/karthik.jpg",
    imageAlt: "Karthik M., family purchase",
  },
  {
    quote: "A meaningful gift, presented with care and backed by trust.",
    name: "Meera S.",
    role: "Gift Buyer",
    imageSrc: "/images/bilva/stories/meera.jpg",
    imageAlt: "Meera S., gift buyer",
  },
  {
    quote: "They helped us choose with patience — the kind of care you remember.",
    name: "Rohit & Naina",
    role: "Wedding Gift",
    imageSrc: "/images/bilva/stories/wedding.jpg",
    imageAlt: "Rohit and Naina, wedding gift",
  },
  {
    quote: "Clear guidance on purity and weight made the decision feel easy.",
    name: "Priya K.",
    role: "First Gold Coin",
    imageSrc: "/images/bilva/stories/priya.jpg",
    imageAlt: "Priya K., first gold coin",
  },
  {
    quote: "A quiet, considered purchase — exactly how precious things should feel.",
    name: "Arjun D.",
    role: "Returning Customer",
    imageSrc: "/images/bilva/stories/arjun.jpg",
    imageAlt: "Arjun D., returning customer",
  },
];
