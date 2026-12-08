/**
 * Default site menu — mirrors `NAV_MENU_DEFAULT` in landing-page/src/data/bilva/navigation.ts.
 * Image paths are landing-page public assets; `importLandingMedia` moves them into object storage.
 */

type Link = { label: string; href: string };

const link = (label: string, href: string): Link => ({ label, href });
const weightChips = (base: string, weights: string[], featuredWeights: string[] = []) =>
  weights.map((w) => ({
    ...link(w, `${base}?weight=${encodeURIComponent(w)}`),
    ...(featuredWeights.includes(w) ? { featured: true } : {}),
  }));

/** Gold weights shown by default in the menu; the rest sit behind "Show more". */
const GOLD_FEATURED_WEIGHTS = ["50 mg", "100 mg", "200 mg", "300 mg"];

const GOLD = "/gold-silver/gold-coins-and-bars";
const SILVER = "/gold-silver/silver-coins-and-bars";
const LAKSHMI_GOLD = "/gold-silver/lakshmi-gold-coin";
const LAKSHMI_SILVER = "/gold-silver/lakshmi-silver-coin";
const RUDRAKSH = "/rudraksh";
const FIVE_MUKHI = "/rudraksh/five-mukhi";
const GEMSTONES = "/gemstones";
const GIFTING = "/gifting";
const GIFTING_SIGNATURE = "/gifting/signature";
const CORPORATE = "/corporate-gifting/signature";
const CORPORATE_ENQUIRY = "/corporate-gifting/signature#enquiry";
const PERSONAL = "/make-it-personal";
const POLICIES = "/policies";

export const NAV_ANNOUNCEMENT_DEFAULT = "Precious pieces. Thoughtfully chosen.";

export const NAV_MENU_DEFAULT = [
  {
    label: "Gold & Silver",
    href: GOLD,
    columns: [
      {
        title: "Shop Gold",
        links: [
          link("Gold Coins", LAKSHMI_GOLD),
          link("Gold Bars", GOLD),
          link("Small Denominations", GOLD),
          link("Artistic Coins", GOLD),
          link("All Gold", GOLD),
        ],
      },
      {
        title: "Shop Silver",
        links: [
          link("Silver Coins", LAKSHMI_SILVER),
          link("Silver Bars", SILVER),
          link("Collectible Designs", SILVER),
          link("Silver Gifts", SILVER),
          link("All Silver", SILVER),
        ],
      },
      {
        title: "Explore by Weight",
        chipGroups: [
          {
            label: "Gold",
            chips: weightChips(GOLD, [
              "50 mg", "100 mg", "200 mg", "300 mg", "400 mg", "500 mg",
              "1 g", "2 g", "5 g", "10 g", "20 g", "50 g", "100 g",
            ], GOLD_FEATURED_WEIGHTS),
          },
          { label: "Silver", chips: weightChips(SILVER, ["5 g", "10 g", "20 g", "50 g", "100 g"]) },
        ],
      },
    ],
    feature: {
      href: GOLD,
      imageSrc: "/images/bilva/menu/gold-silver.webp",
      imageAlt: "Bilva gold coin and silver bar keepsakes",
      eyebrow: "THE BILVA SIGNATURE",
      headline: "Precious metals, thoughtfully made.",
      cta: "Explore the collection",
    },
    bottomLinks: [link("Understand Purity", POLICIES), link("How Metal Pricing Works", POLICIES)],
  },
  {
    label: "Rudraksh",
    href: RUDRAKSH,
    columns: [
      {
        title: "Shop by Mukhi",
        links: [
          link("1 Mukhi", RUDRAKSH),
          link("2 Mukhi", RUDRAKSH),
          link("3 Mukhi", RUDRAKSH),
          link("5 Mukhi", FIVE_MUKHI),
          link("7 Mukhi", RUDRAKSH),
          link("All Rudraksh", RUDRAKSH),
        ],
      },
      {
        title: "Shop by Format",
        links: [
          link("Individual Beads", RUDRAKSH),
          link("Mala & Bracelets", RUDRAKSH),
          link("Gift Sets", RUDRAKSH),
          link("Certified Selection", RUDRAKSH),
        ],
      },
      {
        title: "Explore & Learn",
        links: [
          link("Choosing Your Rudraksh", `${RUDRAKSH}#rudraksh-guide`),
          link("Origins & Characteristics", `${RUDRAKSH}#rudraksh-guide`),
          link("Care & Handling", `${RUDRAKSH}#rudraksh-guide`),
          link("Authenticity & Reports", `${RUDRAKSH}#rudraksh-guide`),
        ],
      },
    ],
    feature: {
      href: RUDRAKSH,
      imageSrc: "/images/bilva/menu/rudraksh.webp",
      imageAlt: "Rudraksha bead on ivory silk",
      eyebrow: "THE BILVA SELECTION",
      headline: "Chosen with care. Rooted in meaning.",
      cta: "Explore Rudraksh",
    },
    bottomLinks: [
      link("Rudraksh Guide", `${RUDRAKSH}#rudraksh-guide`),
      link("Understanding Certification", `${RUDRAKSH}#understanding-certification`),
    ],
  },
  {
    label: "Gemstones",
    href: GEMSTONES,
    columns: [
      {
        title: "Shop Gemstones",
        links: [
          link("Emerald (Panna)", GEMSTONES),
          link("Ruby (Manik)", GEMSTONES),
          link("Blue Sapphire (Neelam)", GEMSTONES),
          link("Yellow Sapphire (Pukhraj)", GEMSTONES),
          link("All Gemstones", GEMSTONES),
        ],
      },
      {
        title: "Coloured Stones",
        links: [
          link("Amethyst", GEMSTONES),
          link("Citrine", GEMSTONES),
          link("Garnet", GEMSTONES),
          link("Tourmaline", GEMSTONES),
          link("All Coloured Stones", GEMSTONES),
        ],
      },
      {
        title: "Discover By",
        links: [
          link("Stone Type", GEMSTONES),
          link("Colour", GEMSTONES),
          link("Carat Weight", GEMSTONES),
          link("Certification", GEMSTONES),
          link("Budget", GEMSTONES),
        ],
      },
    ],
    feature: {
      href: GEMSTONES,
      imageSrc: "/images/bilva/menu/gemstones.webp",
      imageAlt: "Emerald, sapphire and ruby on silk and stone",
      eyebrow: "STONE SELECTION",
      headline: "Character in every stone.",
      cta: "Explore Stones",
    },
    bottomLinks: [link("Gemstone Buying Guide", POLICIES), link("Understanding Reports", POLICIES)],
  },
  {
    label: "Gifting",
    href: GIFTING,
    columns: [
      {
        title: "Shop by Occasion",
        links: [
          link("Weddings", GIFTING),
          link("Anniversaries", GIFTING),
          link("Festivals", GIFTING),
          link("Milestones", GIFTING),
          link("Housewarming", GIFTING),
        ],
      },
      {
        title: "Shop by Recipient",
        links: [
          link("Family & Loved Ones", GIFTING),
          link("Friends", GIFTING),
          link("Clients & Partners", GIFTING),
          link("Employees", GIFTING),
          link("All Gifts", GIFTING),
        ],
      },
      {
        title: "Personalise Your Gift",
        links: [
          link("Engravable Coins", PERSONAL),
          link("Curated Gift Boxes", `${GIFTING}#collection`),
          link("Gift Packaging", GIFTING_SIGNATURE),
          link("Personal Messages", PERSONAL),
          link("Corporate Enquiries", CORPORATE_ENQUIRY),
        ],
      },
    ],
    feature: {
      href: GIFTING,
      imageSrc: "/images/bilva/menu/gifting.webp",
      imageAlt: "Bilva gift box with gold ribbon and coin",
      eyebrow: "THE ART OF GIVING",
      headline: "Meaningful gifts, beautifully presented.",
      cta: "Explore Gifts",
    },
    bottomLinks: [link("Gifting Guide", PERSONAL), link("Corporate Gifting", CORPORATE)],
  },
  { label: "Corporate Gifting", href: CORPORATE },
  { label: "Our Story", href: "/#legacy-trust" },
];
