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
 * Portraits are standalone photos (not cropped from the design mock).
 */
export const CONFIDENCE_REVIEWS: readonly ConfidenceReview[] = [
  {
    quote:
      "The piece felt exactly as promised — elegant, genuine and beautifully presented.",
    name: "Ananya R.",
    role: "Collector",
    imageSrc:
      "https://images.unsplash.com/photo-1607746882042-944635dfe10e?auto=format&fit=crop&w=800&q=80",
    imageAlt: "Ananya R., Bilva collector",
  },
  {
    quote:
      "Pricing was clear, and the experience felt dependable from enquiry to delivery.",
    name: "Karthik M.",
    role: "Family Purchase",
    imageSrc:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80",
    imageAlt: "Karthik M., family purchase",
  },
  {
    quote: "A meaningful gift, presented with care and backed by trust.",
    name: "Meera S.",
    role: "Gift Buyer",
    imageSrc:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80",
    imageAlt: "Meera S., gift buyer",
  },
  {
    quote: "They helped us choose with patience — the kind of care you remember.",
    name: "Rohit & Naina",
    role: "Wedding Gift",
    imageSrc:
      "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=80",
    imageAlt: "Rohit and Naina, wedding gift",
  },
  {
    quote: "Clear guidance on purity and weight made the decision feel easy.",
    name: "Priya K.",
    role: "First Gold Coin",
    imageSrc:
      "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=80",
    imageAlt: "Priya K., first gold coin",
  },
  {
    quote: "A quiet, considered purchase — exactly how precious things should feel.",
    name: "Arjun D.",
    role: "Returning Customer",
    imageSrc:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80",
    imageAlt: "Arjun D., returning customer",
  },
];
