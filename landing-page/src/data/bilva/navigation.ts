import {
  CORPORATE_ENQUIRY_PATH,
  CORPORATE_SIGNATURE_PATH,
  FIVE_MUKHI_RUDRAKSHA_PATH,
  GEMSTONES_PATH,
  GIFTING_PATH,
  GIFTING_SIGNATURE_PATH,
  GOLD_COINS_AND_BARS_PATH,
  LAKSHMI_GOLD_COIN_PATH,
  LAKSHMI_SILVER_COIN_PATH,
  LOGIN_PATH,
  MAKE_IT_PERSONAL_PATH,
  MY_ACCOUNT_PATH,
  MY_BILWA_PATH,
  OUR_STORY_PATH,
  POLICIES_PATH,
  RUDRAKSH_COLLECTION_PATH,
  SILVER_COINS_AND_BARS_PATH,
} from "@/lib/bilva-collection-routes";

/** Menu shape shared with the CRM (`global` / `nav` section payload `menu`). */
/** `featured` chips show by default in a chip group; the rest appear after "Show more". */
export type NavMenuLink = { label: string; href: string; featured?: boolean };

export type NavMenuChipGroup = { label: string; chips: NavMenuLink[] };

export type NavMenuColumn = {
  title: string;
  links?: NavMenuLink[];
  chipGroups?: NavMenuChipGroup[];
};

export type NavMenuFeature = {
  href: string;
  imageSrc: string;
  imageAlt: string;
  eyebrow: string;
  headline: string;
  cta: string;
};

export type NavMenuItem = {
  label: string;
  href: string;
  columns?: NavMenuColumn[];
  feature?: NavMenuFeature | null;
  bottomLinks?: NavMenuLink[];
};

export const NAV_ANNOUNCEMENT = "Precious pieces. Thoughtfully chosen.";

const link = (label: string, href: string): NavMenuLink => ({ label, href });
const weightChips = (base: string, weights: string[], featuredWeights: string[] = []): NavMenuLink[] =>
  weights.map((w) => ({
    ...link(w, `${base}?weight=${encodeURIComponent(w)}`),
    ...(featuredWeights.includes(w) ? { featured: true } : {}),
  }));

const GOLD_FEATURED_WEIGHTS = ["50 mg", "100 mg", "200 mg", "300 mg"];

/** Built-in menu — used when the API is unreachable or has no menu configured. */
export const NAV_MENU_DEFAULT: NavMenuItem[] = [
  {
    label: "Gold & Silver",
    href: GOLD_COINS_AND_BARS_PATH,
    columns: [
      {
        title: "Shop Gold",
        links: [
          link("Gold Coins", LAKSHMI_GOLD_COIN_PATH),
          link("Gold Bars", GOLD_COINS_AND_BARS_PATH),
          link("Small Denominations", GOLD_COINS_AND_BARS_PATH),
          link("Artistic Coins", GOLD_COINS_AND_BARS_PATH),
          link("All Gold", GOLD_COINS_AND_BARS_PATH),
        ],
      },
      {
        title: "Shop Silver",
        links: [
          link("Silver Coins", LAKSHMI_SILVER_COIN_PATH),
          link("Silver Bars", SILVER_COINS_AND_BARS_PATH),
          link("Collectible Designs", SILVER_COINS_AND_BARS_PATH),
          link("Silver Gifts", SILVER_COINS_AND_BARS_PATH),
          link("All Silver", SILVER_COINS_AND_BARS_PATH),
        ],
      },
      {
        title: "Explore by Weight",
        chipGroups: [
          {
            label: "Gold",
            chips: weightChips(GOLD_COINS_AND_BARS_PATH, [
              "50 mg", "100 mg", "200 mg", "300 mg", "400 mg", "500 mg",
              "1 g", "2 g", "5 g", "10 g", "20 g", "50 g", "100 g",
            ], GOLD_FEATURED_WEIGHTS),
          },
          { label: "Silver", chips: weightChips(SILVER_COINS_AND_BARS_PATH, ["5 g", "10 g", "20 g", "50 g", "100 g"]) },
        ],
      },
    ],
    feature: {
      href: GOLD_COINS_AND_BARS_PATH,
      imageSrc: "/images/bilva/menu/gold-silver.webp",
      imageAlt: "Bilva gold coin and silver bar keepsakes",
      eyebrow: "THE BILVA SIGNATURE",
      headline: "Precious metals, thoughtfully made.",
      cta: "Explore the collection",
    },
    bottomLinks: [
      link("Understand Purity", POLICIES_PATH),
      link("How Metal Pricing Works", POLICIES_PATH),
    ],
  },
  {
    label: "Rudraksh",
    href: RUDRAKSH_COLLECTION_PATH,
    columns: [
      {
        title: "Shop by Mukhi",
        links: [
          link("1 Mukhi", RUDRAKSH_COLLECTION_PATH),
          link("2 Mukhi", RUDRAKSH_COLLECTION_PATH),
          link("3 Mukhi", RUDRAKSH_COLLECTION_PATH),
          link("5 Mukhi", FIVE_MUKHI_RUDRAKSHA_PATH),
          link("7 Mukhi", RUDRAKSH_COLLECTION_PATH),
          link("All Rudraksh", RUDRAKSH_COLLECTION_PATH),
        ],
      },
      {
        title: "Shop by Format",
        links: [
          link("Individual Beads", RUDRAKSH_COLLECTION_PATH),
          link("Mala & Bracelets", RUDRAKSH_COLLECTION_PATH),
          link("Gift Sets", RUDRAKSH_COLLECTION_PATH),
          link("Certified Selection", RUDRAKSH_COLLECTION_PATH),
        ],
      },
      {
        title: "Explore & Learn",
        links: [
          link("Choosing Your Rudraksh", `${RUDRAKSH_COLLECTION_PATH}#rudraksh-guide`),
          link("Origins & Characteristics", `${RUDRAKSH_COLLECTION_PATH}#rudraksh-guide`),
          link("Care & Handling", `${RUDRAKSH_COLLECTION_PATH}#rudraksh-guide`),
          link("Authenticity & Reports", `${RUDRAKSH_COLLECTION_PATH}#rudraksh-guide`),
        ],
      },
    ],
    feature: {
      href: RUDRAKSH_COLLECTION_PATH,
      imageSrc: "/images/bilva/menu/rudraksh.webp",
      imageAlt: "Rudraksha bead on ivory silk",
      eyebrow: "THE BILVA SELECTION",
      headline: "Chosen with care. Rooted in meaning.",
      cta: "Explore Rudraksh",
    },
    bottomLinks: [
      link("Rudraksh Guide", `${RUDRAKSH_COLLECTION_PATH}#rudraksh-guide`),
      link("Understanding Certification", `${RUDRAKSH_COLLECTION_PATH}#understanding-certification`),
    ],
  },
  {
    label: "Gemstones",
    href: GEMSTONES_PATH,
    columns: [
      {
        title: "Shop Gemstones",
        links: [
          link("Emerald (Panna)", GEMSTONES_PATH),
          link("Ruby (Manik)", GEMSTONES_PATH),
          link("Blue Sapphire (Neelam)", GEMSTONES_PATH),
          link("Yellow Sapphire (Pukhraj)", GEMSTONES_PATH),
          link("All Gemstones", GEMSTONES_PATH),
        ],
      },
      {
        title: "Coloured Stones",
        links: [
          link("Amethyst", GEMSTONES_PATH),
          link("Citrine", GEMSTONES_PATH),
          link("Garnet", GEMSTONES_PATH),
          link("Tourmaline", GEMSTONES_PATH),
          link("All Coloured Stones", GEMSTONES_PATH),
        ],
      },
      {
        title: "Discover By",
        links: [
          link("Stone Type", GEMSTONES_PATH),
          link("Colour", GEMSTONES_PATH),
          link("Carat Weight", GEMSTONES_PATH),
          link("Certification", GEMSTONES_PATH),
          link("Budget", GEMSTONES_PATH),
        ],
      },
    ],
    feature: {
      href: GEMSTONES_PATH,
      imageSrc: "/images/bilva/menu/gemstones.webp",
      imageAlt: "Emerald, sapphire and ruby on silk and stone",
      eyebrow: "STONE SELECTION",
      headline: "Character in every stone.",
      cta: "Explore Stones",
    },
    bottomLinks: [
      link("Gemstone Buying Guide", POLICIES_PATH),
      link("Understanding Reports", POLICIES_PATH),
    ],
  },
  {
    label: "Gifting",
    href: GIFTING_PATH,
    columns: [
      {
        title: "Shop by Occasion",
        links: [
          link("Weddings", GIFTING_PATH),
          link("Anniversaries", GIFTING_PATH),
          link("Festivals", GIFTING_PATH),
          link("Milestones", GIFTING_PATH),
          link("Housewarming", GIFTING_PATH),
        ],
      },
      {
        title: "Shop by Recipient",
        links: [
          link("Family & Loved Ones", GIFTING_PATH),
          link("Friends", GIFTING_PATH),
          link("Clients & Partners", GIFTING_PATH),
          link("Employees", GIFTING_PATH),
          link("All Gifts", GIFTING_PATH),
        ],
      },
      {
        title: "Personalise Your Gift",
        links: [
          link("Engravable Coins", MAKE_IT_PERSONAL_PATH),
          link("Curated Gift Boxes", `${GIFTING_PATH}#collection`),
          link("Gift Packaging", GIFTING_SIGNATURE_PATH),
          link("Personal Messages", MAKE_IT_PERSONAL_PATH),
          link("Corporate Enquiries", CORPORATE_ENQUIRY_PATH),
        ],
      },
    ],
    feature: {
      href: GIFTING_PATH,
      imageSrc: "/images/bilva/menu/gifting.webp",
      imageAlt: "Bilva gift box with gold ribbon and coin",
      eyebrow: "THE ART OF GIVING",
      headline: "Meaningful gifts, beautifully presented.",
      cta: "Explore Gifts",
    },
    bottomLinks: [
      link("Gifting Guide", MAKE_IT_PERSONAL_PATH),
      link("Corporate Gifting", CORPORATE_SIGNATURE_PATH),
    ],
  },
  { label: "Corporate Gifting", href: CORPORATE_SIGNATURE_PATH },
  { label: "Our Story", href: OUR_STORY_PATH },
];

export type NavAccountMenuItem = {
  id: string;
  label: string;
  href: string;
  isLogout?: boolean;
};

/** Account icon dropdown — mirrors My Bilva sections + logout. */
export const NAV_ACCOUNT_MENU: readonly NavAccountMenuItem[] = [
  { id: "overview", label: "Overview", href: MY_BILWA_PATH },
  { id: "orders", label: "My orders", href: `${MY_BILWA_PATH}#latest-order` },
  { id: "account", label: "My account", href: MY_ACCOUNT_PATH },
  { id: "certificates", label: "Certificates", href: `${MY_BILWA_PATH}#documents` },
  { id: "addresses", label: "Addresses", href: `${MY_BILWA_PATH}#quick-links` },
  { id: "logout", label: "Log out", href: LOGIN_PATH, isLogout: true },
];
