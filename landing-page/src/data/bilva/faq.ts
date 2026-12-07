import { CONTACT_PATH, MY_BILWA_PATH, POLICIES_PATH, REFUND_PATH } from "@/lib/bilva-collection-routes";

export type FaqCategoryId =
  | "orders"
  | "products"
  | "pricing"
  | "returns"
  | "gifting"
  | "account";

export type FaqItem = {
  id: string;
  category: FaqCategoryId;
  question: string;
  answer: string;
};

export type FaqCategory = {
  id: FaqCategoryId;
  label: string;
};

export const FAQ_CATEGORIES: readonly FaqCategory[] = [
  { id: "orders", label: "Orders & delivery" },
  { id: "products", label: "Products & authenticity" },
  { id: "pricing", label: "Pricing & payment" },
  { id: "returns", label: "Returns & refunds" },
  { id: "gifting", label: "Gifting" },
  { id: "account", label: "Account & documents" },
] as const;

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "order-track",
    category: "orders",
    question: "How do I track my order?",
    answer:
      "Once your order is confirmed, you can follow its status in My Bilva. You will also receive email updates at each key milestone — confirmation, dispatch and delivery.",
  },
  {
    id: "order-timeline",
    category: "orders",
    question: "How long does delivery usually take?",
    answer:
      "Most ready-to-ship pieces are fulfilled within 3–7 business days, depending on your location and product availability. Engraving, custom packaging or made-to-order pieces may take longer.",
  },
  {
    id: "order-change",
    category: "orders",
    question: "Can I change or cancel an order after placing it?",
    answer:
      "If your order has not yet been processed for dispatch, our team can often help with changes or cancellation. Contact support with your order number as soon as possible.",
  },
  {
    id: "order-insured",
    category: "orders",
    question: "Are shipments insured?",
    answer:
      "Yes. Eligible Bilva deliveries are covered with insured shipping. Full details are outlined in our shipping and insurance policy.",
  },
  {
    id: "product-purity",
    category: "products",
    question: "How do I know the purity and weight of a piece?",
    answer:
      "Each product page lists purity, weight and key specifications. Eligible metal pieces also carry hallmark or authenticity details that accompany your purchase.",
  },
  {
    id: "product-certificate",
    category: "products",
    question: "Will I receive a certificate with my purchase?",
    answer:
      "Hallmark and authenticity documentation accompany eligible purchases. You can also find related documents in your Bilva account after delivery.",
  },
  {
    id: "product-difference",
    category: "products",
    question: "What is the difference between coins, bars and gift sets?",
    answer:
      "Coins and bars are precious-metal pieces defined by weight and purity. Gift sets combine selected pieces with presentation packaging suited for occasions, milestones and corporate gifting.",
  },
  {
    id: "pricing-sample",
    category: "pricing",
    question: "Why do some prices show as “Price on enquiry”?",
    answer:
      "Certain made-to-order, engraved or bulk pieces are quoted individually so we can confirm metal rates, quantity and packaging before you commit.",
  },
  {
    id: "pricing-breakdown",
    category: "pricing",
    question: "Will I see a clear price breakdown before paying?",
    answer:
      "Yes. At checkout you can review product price, applicable charges and the final amount before completing payment.",
  },
  {
    id: "pricing-methods",
    category: "pricing",
    question: "Which payment methods do you accept?",
    answer:
      "We support common UPI, card and net-banking options at checkout. Available methods are shown when you proceed to payment.",
  },
  {
    id: "return-policy",
    category: "returns",
    question: "What is your returns and refunds policy?",
    answer:
      "Return eligibility depends on the product type and condition. Please review our returns & refunds policy, or contact support with your order details for guidance.",
  },
  {
    id: "return-damaged",
    category: "returns",
    question: "What if my order arrives damaged?",
    answer:
      "Contact us promptly with your order number and clear photos of the packaging and piece. Our team will guide you through inspection and the next steps.",
  },
  {
    id: "gift-personal",
    category: "gifting",
    question: "Can I send a gift directly to someone else?",
    answer:
      "Yes. You can ship to your address or directly to the recipient with discreet, insured packaging. Add occasion notes during checkout or enquiry when personalisation is needed.",
  },
  {
    id: "gift-corporate",
    category: "gifting",
    question: "Do you offer corporate or bulk gifting?",
    answer:
      "Yes. Bilva supports team, client and milestone gifting with curated sets and presentation options. Share your quantity and timeline through corporate enquiry for a tailored quote.",
  },
  {
    id: "gift-engrave",
    category: "gifting",
    question: "Can gifts be engraved or personalised?",
    answer:
      "Select pieces support engraving or a personalised message card. Availability depends on the product — look for personalisation options on the piece page or enquire with our team.",
  },
  {
    id: "account-docs",
    category: "account",
    question: "Where can I find invoices and certificates?",
    answer:
      "After purchase, invoices and eligible product documents are available in your Bilva account under Documents / My Bilva.",
  },
  {
    id: "account-login",
    category: "account",
    question: "I cannot sign in to my account. What should I do?",
    answer:
      "Try resetting your password from the sign-in page. If you still need help, contact support with the email linked to your account.",
  },
] as const;

export const FAQ_PAGE = {
  breadcrumbCurrent: "FAQs",
  eyebrow: "HELP CENTRE",
  title: "Frequently asked questions",
  description:
    "Quick answers on orders, products, pricing, gifting and your Bilva account.",
  categories: FAQ_CATEGORIES,
  items: FAQ_ITEMS,
  emptyLabel: "No questions in this category yet.",
  contactCta: {
    title: "Still need help?",
    body: "Our team can assist with order updates, documentation and gifting enquiries.",
    primary: { label: "Contact support", href: CONTACT_PATH },
    secondary: { label: "Track an order", href: MY_BILWA_PATH },
    policies: { label: "Shipping & policies", href: POLICIES_PATH },
    refunds: { label: "Returns & refunds", href: REFUND_PATH },
  },
} as const;
