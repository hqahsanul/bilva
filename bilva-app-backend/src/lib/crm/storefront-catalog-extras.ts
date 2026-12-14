/**
 * Storefront pieces that are still drawn from the marketing pages.
 * Seeded into the CRM catalog with the photo the page already shows.
 */
type Thumb = "gcoin" | "scoin" | "sbar" | "gbar" | "rud" | "gem" | "gift";

type CatalogProduct = {
  sku: string;
  name: string;
  category: string;
  detailLine: string;
  metalLine: string;
  thumb: Thumb;
  stock: number;
  price: number;
  priceType: "Live-rate" | "Fixed";
  packWeight: number;
  box: string;
  hsn: string;
  documentation: "Ready";
  status: "Published";
  purity?: string;
  metalWeightG?: number;
  metal?: "Gold" | "Silver";
  productType: string;
  collectionName: string;
  featuredOnStorefront: boolean;
  tags: string[];
  shortDescription: string;
  photos: { url: string; caption: string; isCover: true; sortOrder: 0 }[];
};

function shot(url: string, caption: string): CatalogProduct["photos"] {
  return [{ url, caption, isCover: true, sortOrder: 0 }];
}

function bullion(input: {
  sku: string;
  name: string;
  metal: "Gold" | "Silver";
  kind: "coin" | "bar";
  grams: number;
  price: number;
  image: string;
  collectionName: string;
  tags?: string[];
}): CatalogProduct {
  const gold = input.metal === "Gold";
  const purity = gold ? "24K (999)" : "999";
  const thumb: Thumb =
    input.kind === "bar" ? (gold ? "gbar" : "sbar") : gold ? "gcoin" : "scoin";
  return {
    sku: input.sku,
    name: input.name,
    category: input.kind === "bar" ? "Bars" : "Coins",
    detailLine: `${input.metal} · ${purity}`,
    metalLine: `Metal wt: ${input.grams}g`,
    thumb,
    stock: 16,
    price: input.price,
    priceType: "Live-rate",
    packWeight: input.grams + (input.kind === "bar" ? 50 : 40),
    box: input.kind === "bar" ? "14 × 9 × 3 cm" : "12 × 10 × 3 cm",
    hsn: input.kind === "bar" ? (gold ? "7108" : "7106") : "7118",
    documentation: "Ready",
    status: "Published",
    purity,
    metalWeightG: input.grams,
    metal: input.metal,
    productType: `${input.metal} ${input.kind}`,
    collectionName: input.collectionName,
    featuredOnStorefront: true,
    tags: input.tags ?? [input.collectionName.toLowerCase(), input.metal.toLowerCase()],
    shortDescription: `${input.metal} · ${purity} · ${input.grams} g`,
    photos: shot(input.image, input.name),
  };
}

function fixed(input: {
  sku: string;
  name: string;
  category: string;
  detailLine: string;
  metalLine: string;
  thumb: Thumb;
  price: number;
  image: string;
  productType: string;
  collectionName: string;
  tags: string[];
  hsn: string;
  box?: string;
  packWeight?: number;
}): CatalogProduct {
  return {
    sku: input.sku,
    name: input.name,
    category: input.category,
    detailLine: input.detailLine,
    metalLine: input.metalLine,
    thumb: input.thumb,
    stock: 12,
    price: input.price,
    priceType: "Fixed",
    packWeight: input.packWeight ?? 40,
    box: input.box ?? "12 × 8 × 3 cm",
    hsn: input.hsn,
    documentation: "Ready",
    status: "Published",
    productType: input.productType,
    collectionName: input.collectionName,
    featuredOnStorefront: true,
    tags: input.tags,
    shortDescription: input.detailLine,
    photos: shot(input.image, input.name),
  };
}

const goldCoin = (
  sku: string,
  name: string,
  grams: number,
  price: number,
  image: string,
  collectionName = "Gold coins & bars",
) => bullion({ sku, name, metal: "Gold", kind: "coin", grams, price, image, collectionName });

const goldBar = (sku: string, name: string, grams: number, price: number, image: string) =>
  bullion({
    sku,
    name,
    metal: "Gold",
    kind: "bar",
    grams,
    price,
    image,
    collectionName: "Gold coins & bars",
  });

const silverCoin = (
  sku: string,
  name: string,
  grams: number,
  price: number,
  image: string,
  collectionName = "Silver coins & bars",
) => bullion({ sku, name, metal: "Silver", kind: "coin", grams, price, image, collectionName });

const silverBar = (sku: string, name: string, grams: number, price: number, image: string) =>
  bullion({
    sku,
    name,
    metal: "Silver",
    kind: "bar",
    grams,
    price,
    image,
    collectionName: "Silver coins & bars",
  });

export const STOREFRONT_CATALOG_EXTRAS: CatalogProduct[] = [
  goldCoin("BLW-GLD-LEAF-1", "Bilva Leaf Gold Coin", 1, 12450, "/images/bilva/bestseller-gold-coin-master.webp"),
  goldCoin("BLW-GLD-SACRED-10", "Sacred Motif Gold Coin", 10, 124500, "/images/bilva/signature-first-gold-coin.webp"),
  goldCoin("BLW-GLD-SMALL-05", "Small Beginnings Coin", 0.5, 6225, "/images/bilva/bestseller-gold-denominations-master.webp"),
  goldCoin("BLW-GLD-COIN-1", "Bilva Gold Coin 1g", 1, 11500, "/images/bilva/bestseller-clean-gold-coin.webp"),
  goldCoin("BLW-GLD-COIN-2", "Bilva Gold Coin 2g", 2, 23000, "/images/bilva/bestseller-gold-coin-clean.webp"),
  goldCoin("BLW-GLD-COIN-5", "Bilva Gold Coin 5g", 5, 57500, "/images/bilva/gold-coin-24k-master.png"),
  goldCoin("BLW-GLD-COIN-10", "Bilva Gold Coin 10g", 10, 115000, "/images/bilva/lakshmi-gold/specs-coin.png"),
  goldCoin("BLW-GLD-COIN-20", "Bilva Gold Coin 20g", 20, 230000, "/images/bilva/lakshmi-gold/hero-coin.png"),
  goldCoin("BLW-GLD-COIN-50", "Bilva Gold Coin 50g", 50, 575000, "/images/bilva/bestseller-gold-coin-master.webp"),
  goldCoin("BLW-GLD-LAK-5", "Lakshmi Gold Coin", 5, 79450, "/images/bilva/lakshmi-gold/specs-coin.png"),
  goldCoin("BLW-GLD-LOTUS-2", "Lotus Gold Coin", 2, 31780, "/images/bilva/lakshmi-gold/related-lotus.png"),
  goldCoin("BLW-GLD-LAK-GIFT", "Lakshmi Gold Coin (Gift)", 5, 62250, "/images/bilva/lakshmi-silver/related-gold.png", "Gifting"),
  goldBar("BLW-GLD-ART-5", "Artisan Gold Bar", 5, 62250, "/images/bilva/bestseller-gold-bar.webp"),
  goldBar("BLW-GLD-BAR-10", "10 g Gold Bar", 10, 158900, "/images/bilva/lakshmi-gold/related-bar.png"),

  silverCoin("BLW-SLV-LEAF-10", "Bilva Leaf Silver Coin", 10, 1450, "/images/bilva/bestseller-gold-coin-master.webp"),
  silverCoin("BLW-SLV-HER-20", "Heritage Silver Coin", 20, 2900, "/images/bilva/bestseller-clean-gold-coin.webp"),
  silverCoin("BLW-SLV-SACRED-25", "Sacred Motif Silver Coin", 25, 3625, "/images/bilva/signature-first-gold-coin.webp"),
  silverCoin("BLW-SLV-SMALL-5", "Small Beginnings Silver Coin", 5, 725, "/images/bilva/bestseller-gold-denominations-master.webp"),
  silverCoin("BLW-SLV-LOTUS-20", "Lotus Silver Coin", 20, 3200, "/images/bilva/bestseller-silver-coin-clean.webp"),
  silverCoin("BLW-SLV-LAK-50", "Lakshmi Silver Coin", 50, 7800, "/images/bilva/bestseller-silver-coin-master.webp"),
  silverCoin("BLW-SLV-BLESS-20", "Silver Blessings Coin", 20, 2250, "/images/bilva/lakshmi-gold/related-silver.png"),
  silverCoin("BLW-SLV-GAN-20", "Ganesha Silver Coin", 20, 2900, "/images/bilva/lakshmi-silver/related-ganesha.png"),
  silverBar("BLW-SLV-CLASSIC-50", "Classic Silver Bar", 50, 7250, "/images/bilva/lakshmi-silver/related-bar.png"),
  silverBar("BLW-SLV-ART-100", "Artisan Silver Bar", 100, 14500, "/images/bilva/bestseller-gold-bar.webp"),

  fixed({
    sku: "BLW-RUD-5BEAD",
    name: "5 Mukhi Rudraksh Bead",
    category: "Spiritual",
    detailLine: "Natural bead · 18 mm",
    metalLine: "5 Mukhi",
    thumb: "rud",
    price: 650,
    image: "/images/bilva/rudraksh/browse.webp",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "5 mukhi"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-MALA",
    name: "Rudraksh Mala",
    category: "Spiritual",
    detailLine: "5 Mukhi · 108 beads",
    metalLine: "Mala",
    thumb: "rud",
    price: 2950,
    image: "/images/bilva/five-mukhi/related-mala.png",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "mala"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-BR21",
    name: "Rudraksh Bracelet",
    category: "Spiritual",
    detailLine: "5 Mukhi · 21 beads",
    metalLine: "Bracelet",
    thumb: "rud",
    price: 1450,
    image: "/images/bilva/rudraksh/bracelet.webp",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "bracelet"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-6",
    name: "6 Mukhi Rudraksh",
    category: "Spiritual",
    detailLine: "Single bead · 16 mm",
    metalLine: "6 Mukhi",
    thumb: "rud",
    price: 1250,
    image: "/images/bilva/rudraksh/browse.webp",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "6 mukhi"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-PEND",
    name: "Rudraksh Pendant",
    category: "Spiritual",
    detailLine: "Bead with silver cap",
    metalLine: "Pendant",
    thumb: "rud",
    price: 2250,
    image: "/images/bilva/rudraksh/bracelet.webp",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "pendant"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-GIFT",
    name: "Rudraksh Gift Set",
    category: "Spiritual",
    detailLine: "Bead and keepsake case",
    metalLine: "Gift set",
    thumb: "gift",
    price: 3200,
    image: "/images/bilva/rudraksh/hero.jpg",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "gift"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-5MUKHI",
    name: "Five Mukhi Rudraksha",
    category: "Spiritual",
    detailLine: "Natural bead · 18 mm",
    metalLine: "5 Mukhi",
    thumb: "rud",
    price: 1850,
    image: "/images/bilva/five-mukhi/hero.png",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "5 mukhi"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-3",
    name: "Three Mukhi Rudraksha",
    category: "Spiritual",
    detailLine: "Natural Rudraksha",
    metalLine: "3 Mukhi",
    thumb: "rud",
    price: 1250,
    image: "/images/bilva/five-mukhi/related-1.png",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "3 mukhi"],
    hsn: "0602",
  }),
  fixed({
    sku: "BLW-RUD-7",
    name: "Seven Mukhi Rudraksha",
    category: "Spiritual",
    detailLine: "Natural Rudraksha",
    metalLine: "7 Mukhi",
    thumb: "rud",
    price: 1650,
    image: "/images/bilva/five-mukhi/related-2.png",
    productType: "Rudraksha",
    collectionName: "Rudraksh",
    tags: ["rudraksh", "7 mukhi"],
    hsn: "0602",
  }),

  fixed({
    sku: "BLW-GEM-YS",
    name: "Yellow Sapphire",
    category: "Gemstones",
    detailLine: "Octagon · 3.6 ct",
    metalLine: "Loose stone",
    thumb: "gem",
    price: 39800,
    image: "/images/bilva/banner-exact-gemstones-2x.jpg",
    productType: "Gemstone",
    collectionName: "Gemstones",
    tags: ["gemstone", "yellow sapphire"],
    hsn: "7103",
    box: "8 × 6 × 3 cm",
    packWeight: 20,
  }),
  fixed({
    sku: "BLW-GEM-CE",
    name: "Cat's Eye",
    category: "Gemstones",
    detailLine: "Cabochon · 5.0 ct",
    metalLine: "Loose stone",
    thumb: "gem",
    price: 28500,
    image: "/images/bilva/collection-gemstones-raw.webp",
    productType: "Gemstone",
    collectionName: "Gemstones",
    tags: ["gemstone", "cat's eye"],
    hsn: "7103",
    box: "8 × 6 × 3 cm",
    packWeight: 20,
  }),
  fixed({
    sku: "BLW-GEM-HS",
    name: "Hessonite",
    category: "Gemstones",
    detailLine: "Oval · 6.2 ct",
    metalLine: "Loose stone",
    thumb: "gem",
    price: 18900,
    image: "/images/bilva/banner-exact-gemstones-2x.jpg",
    productType: "Gemstone",
    collectionName: "Gemstones",
    tags: ["gemstone", "hessonite"],
    hsn: "7103",
    box: "8 × 6 × 3 cm",
    packWeight: 20,
  }),
  fixed({
    sku: "BLW-GEM-EP",
    name: "Emerald Pear",
    category: "Gemstones",
    detailLine: "Pear · 2.4 ct",
    metalLine: "Loose stone",
    thumb: "gem",
    price: 54200,
    image: "/images/bilva/collection-gemstones-raw.webp",
    productType: "Gemstone",
    collectionName: "Gemstones",
    tags: ["gemstone", "emerald"],
    hsn: "7103",
    box: "8 × 6 × 3 cm",
    packWeight: 20,
  }),
  fixed({
    sku: "BLW-GEM-RR",
    name: "Ruby Round",
    category: "Gemstones",
    detailLine: "Round · 1.9 ct",
    metalLine: "Loose stone",
    thumb: "gem",
    price: 41000,
    image: "/images/bilva/banner-exact-gemstones-2x.jpg",
    productType: "Gemstone",
    collectionName: "Gemstones",
    tags: ["gemstone", "ruby"],
    hsn: "7103",
    box: "8 × 6 × 3 cm",
    packWeight: 20,
  }),

  fixed({
    sku: "BLW-GFT-HER",
    name: "Heritage Gift Presentation",
    category: "Gifting",
    detailLine: "Gold coin with signature box",
    metalLine: "Gift set",
    thumb: "gift",
    price: 68500,
    image: "/images/bilva/brand/category-gifting.png",
    productType: "Gift set",
    collectionName: "Signature",
    tags: ["gifting", "signature"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 280,
  }),
  fixed({
    sku: "BLW-GFT-EXEC",
    name: "Executive Silver Coin Set",
    category: "Gifting",
    detailLine: "Silver · Presentation box",
    metalLine: "Price on enquiry",
    thumb: "gift",
    price: 0,
    image: "/images/bilva/bestseller-silver-coin-master.webp",
    productType: "Gift set",
    collectionName: "Gifting",
    tags: ["gifting", "enquiry"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 280,
  }),
  fixed({
    sku: "BLW-GFT-CLIENT",
    name: "Client Appreciation Gift",
    category: "Gifting",
    detailLine: "Gold coin · Gift box",
    metalLine: "Price on enquiry",
    thumb: "gift",
    price: 0,
    image: "/images/bilva/bestseller-gold-coin-master.webp",
    productType: "Gift set",
    collectionName: "Gifting",
    tags: ["gifting", "enquiry"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 280,
  }),
  fixed({
    sku: "BLW-GFT-TEAM",
    name: "Team Milestone Silver",
    category: "Gifting",
    detailLine: "Silver bar · Gift set",
    metalLine: "Price on enquiry",
    thumb: "gift",
    price: 0,
    image: "/images/bilva/bestseller-gold-bar-master.webp",
    productType: "Gift set",
    collectionName: "Gifting",
    tags: ["gifting", "enquiry"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 280,
  }),
  fixed({
    sku: "BLW-GFT-FEST",
    name: "Festive Recognition Set",
    category: "Gifting",
    detailLine: "Mixed coins · Gift set",
    metalLine: "Price on enquiry",
    thumb: "gift",
    price: 0,
    image: "/images/bilva/signature-celebration-gift-set-2x.webp",
    productType: "Gift set",
    collectionName: "Gifting",
    tags: ["gifting", "enquiry"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 280,
  }),
  fixed({
    sku: "BLW-GFT-LEAD",
    name: "Leadership Keepsake",
    category: "Gifting",
    detailLine: "Gold coin · Premium case",
    metalLine: "Price on enquiry",
    thumb: "gift",
    price: 0,
    image: "/images/bilva/brand/hero-gold-bars.png",
    productType: "Gift set",
    collectionName: "Gifting",
    tags: ["gifting", "enquiry"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 280,
  }),
  fixed({
    sku: "BLW-GFT-CORP",
    name: "Corporate Signature Set",
    category: "Gifting",
    detailLine: "Gold & silver · Gift box",
    metalLine: "Price on enquiry",
    thumb: "gift",
    price: 0,
    image: "/images/bilva/corporate/set-partnership-commemorative.png",
    productType: "Gift set",
    collectionName: "Gifting",
    tags: ["gifting", "corporate"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 280,
  }),

  fixed({
    sku: "BLW-CORP-LITTLE",
    name: "Little Gold Keepsake",
    category: "Corporate",
    detailLine: "Gold coin · Gift box",
    metalLine: "Corporate gift",
    thumb: "gift",
    price: 6225,
    image: "/images/bilva/bestseller-gold-coin-master.webp",
    productType: "Corporate gift set",
    collectionName: "Corporate",
    tags: ["corporate", "gifting"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 240,
  }),
  fixed({
    sku: "BLW-CORP-SILV",
    name: "Silver Celebration Set",
    category: "Corporate",
    detailLine: "Silver coins · Gift box",
    metalLine: "Corporate gift",
    thumb: "gift",
    price: 4350,
    image: "/images/bilva/bestseller-silver-coin-master.webp",
    productType: "Corporate gift set",
    collectionName: "Corporate",
    tags: ["corporate", "gifting"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 240,
  }),
  fixed({
    sku: "BLW-CORP-WED",
    name: "Wedding Blessing Coin",
    category: "Corporate",
    detailLine: "Gold · Occasion gift",
    metalLine: "Corporate gift",
    thumb: "gift",
    price: 12450,
    image: "/images/bilva/signature-first-gold-coin.webp",
    productType: "Corporate gift set",
    collectionName: "Corporate",
    tags: ["corporate", "wedding"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 240,
  }),
  fixed({
    sku: "BLW-CORP-RUD",
    name: "Rudraksh Keepsake",
    category: "Corporate",
    detailLine: "Rudraksh · Gift presentation",
    metalLine: "Corporate gift",
    thumb: "gift",
    price: 2450,
    image: "/images/bilva/bestseller-rudraksh-bracelet-master.webp",
    productType: "Corporate gift set",
    collectionName: "Corporate",
    tags: ["corporate", "rudraksh"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 180,
  }),
  fixed({
    sku: "BLW-CORP-MSIL",
    name: "Milestone Silver Gift",
    category: "Corporate",
    detailLine: "Silver bar · Personal gift",
    metalLine: "Corporate gift",
    thumb: "gift",
    price: 7250,
    image: "/images/bilva/bestseller-gold-bar-master.webp",
    productType: "Corporate gift set",
    collectionName: "Corporate",
    tags: ["corporate", "milestones"],
    hsn: "7114",
    box: "20 × 15 × 7 cm",
    packWeight: 240,
  }),
  fixed({
    sku: "BLW-CORP-SIG",
    name: "Signature Gift Box",
    category: "Corporate",
    detailLine: "Gold & silver · Gift set",
    metalLine: "Corporate gift",
    thumb: "gift",
    price: 19500,
    image: "/images/bilva/corporate/set-leadership-appreciation.png",
    productType: "Corporate gift set",
    collectionName: "Corporate",
    tags: ["corporate", "gifting"],
    hsn: "7114",
    box: "22 × 16 × 7 cm",
    packWeight: 280,
  }),
  fixed({
    sku: "BLW-CORP-PART",
    name: "Partnership Commemorative Set",
    category: "Corporate",
    detailLine: "For clients & collaborators",
    metalLine: "Price on enquiry",
    thumb: "gift",
    price: 0,
    image: "/images/bilva/corporate/set-partnership-commemorative.png",
    productType: "Corporate gift set",
    collectionName: "Corporate",
    tags: ["corporate", "enquiry"],
    hsn: "7114",
    box: "22 × 16 × 7 cm",
    packWeight: 280,
  }),
];
