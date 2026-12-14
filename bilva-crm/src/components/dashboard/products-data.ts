export type ProductThumb = "gcoin" | "scoin" | "sbar" | "gbar" | "rud" | "gem" | "gift";

export type ProductRow = {
  id?: string;
  name: string;
  sku: string;
  category: string;
  detailLine: string;
  metalLine: string;
  thumb: ProductThumb;
  stock: number;
  lowStockAt?: number;
  price: number;
  priceType: "Live-rate" | "Fixed";
  packWeight: number;
  box: string;
  hsn: string;
  documentation: "Ready" | "Needs certificate";
  status: "Published" | "Draft";
  coverUrl?: string | null;
};

export const PRODUCT_STATS = [
  { label: "All products", value: "186", icon: "layers" as const, warn: false },
  { label: "Active", value: "154", icon: "check" as const, warn: false },
  { label: "Low stock", value: "12", icon: "alert" as const, warn: true },
  { label: "Incomplete shipping data", value: "8", icon: "truck" as const, warn: true },
];

export const PRODUCT_CHECKLIST = [
  {
    id: "sku",
    title: "Confirm SKU and variant",
    detail: "Ensure correct SKU, name and variant (e.g., weight, purity, size) are assigned.",
  },
  {
    id: "pack",
    title: "Confirm packed weight and dimensions",
    detail: "Enter the shipping package weight and box dimensions (L × W × H) accurately.",
  },
  {
    id: "hsn",
    title: "Verify invoice tax classification",
    detail: "Check and confirm the correct HSN / tax classification as per applicable tax laws.",
  },
  {
    id: "cert",
    title: "Attach applicable certification",
    detail: "Upload required certificates (e.g., purity, assay, authenticity) for relevant items.",
  },
] as const;

export const PRODUCTS_NEEDING_COMPLETION = [
  {
    name: "Ruby Loose Gemstone 3.2ct",
    sku: "BLW-RB-032",
    thumb: "gem" as const,
    issueTitle: "Missing package dimensions",
    issueDetail: "Add box dimensions (L × W × H) for shipping.",
    tone: "warn" as const,
  },
  {
    name: "Gift Box (Assorted)",
    sku: "BLW-GFT-001",
    thumb: "gift" as const,
    issueTitle: "HSN missing",
    issueDetail: "Add and verify the correct HSN / tax classification.",
    tone: "bad" as const,
  },
];

function P(
  name: string,
  sku: string,
  category: string,
  detailLine: string,
  metalLine: string,
  thumb: ProductThumb,
  stock: number,
  price: number,
  priceType: "Live-rate" | "Fixed",
  packWeight: number,
  box: string,
  hsn: string,
  documentation: "Ready" | "Needs certificate",
  status: "Published" | "Draft",
): ProductRow {
  return {
    name,
    sku,
    category,
    detailLine,
    metalLine,
    thumb,
    stock,
    price,
    priceType,
    packWeight,
    box,
    hsn,
    documentation,
    status,
  };
}

const SEED: ProductRow[] = [
  P(
    "Lakshmi Gold Coin 5g",
    "BLW-GC-005",
    "Coins",
    "Gold · 24K 999",
    "Metal wt: 5g",
    "gcoin",
    24,
    55750,
    "Live-rate",
    85,
    "12 × 10 × 3 cm",
    "7118",
    "Ready",
    "Published",
  ),
  P(
    "Silver Bar 100g",
    "BLW-SB-100",
    "Bars",
    "Silver · 999",
    "Metal wt: 100g",
    "sbar",
    18,
    12340,
    "Live-rate",
    230,
    "15 × 8 × 4 cm",
    "7106",
    "Ready",
    "Published",
  ),
  P(
    "5 Mukhi Rudraksha",
    "BLW-RD-005",
    "Spiritual",
    "Rudraksha",
    "(5 Mukhi)",
    "rud",
    3,
    750,
    "Fixed",
    20,
    "8 × 6 × 3 cm",
    "0602",
    "Ready",
    "Published",
  ),
  P(
    "Ruby Loose Gemstone 3.2ct",
    "BLW-RB-032",
    "Gemstones",
    "Ruby",
    "Metal wt: 3.2 ct",
    "gem",
    11,
    128000,
    "Fixed",
    12,
    "—",
    "7103",
    "Needs certificate",
    "Draft",
  ),
  P(
    "Gold Bar 10g",
    "BLW-GB-010",
    "Bars",
    "Gold · 24K 999",
    "Metal wt: 10g",
    "gbar",
    36,
    111500,
    "Live-rate",
    105,
    "14 × 9 × 3 cm",
    "7108",
    "Ready",
    "Published",
  ),
  P(
    "Gift Box (Assorted)",
    "BLW-GFT-001",
    "Gifting",
    "Assorted items",
    "(Non-metal)",
    "gift",
    20,
    1499,
    "Fixed",
    320,
    "20 × 15 × 7 cm",
    "Missing",
    "Ready",
    "Draft",
  ),
];

const GEMS = [
  "Emerald 2.1ct",
  "Blue Sapphire 4.0ct",
  "Pearl 6.5ct",
  "Garnet 5.2ct",
  "Yellow Sapphire 3.8ct",
  "Amethyst 7.0ct",
];
const GIFTS = ["Premium", "Festive", "Diwali Special", "Wedding", "Corporate", "Return"];

type Family = {
  thumb: ProductThumb;
  prefix: string;
  weights: number[];
  name: (w: number) => string;
  category: string;
  detailLine: string | ((w: number) => string);
  metalLine: (w: number) => string;
  price: (w: number) => number;
  priceType: "Live-rate" | "Fixed";
  packWeight: (w: number) => number;
  box: string;
  hsn: string;
};

const FAMILIES: Family[] = [
  {
    thumb: "gcoin",
    prefix: "GC",
    weights: [1, 2, 8, 10, 20, 50],
    name: (w) => `Lakshmi Gold Coin ${w}g`,
    category: "Coins",
    detailLine: "Gold · 24K 999",
    metalLine: (w) => `Metal wt: ${w}g`,
    price: (w) => w * 11150,
    priceType: "Live-rate",
    packWeight: (w) => 20 + w * 3,
    box: "12 × 10 × 3 cm",
    hsn: "7118",
  },
  {
    thumb: "scoin",
    prefix: "SC",
    weights: [10, 20, 50, 100],
    name: (w) => `Silver Blessing Coin ${w}g`,
    category: "Coins",
    detailLine: "Silver · 999",
    metalLine: (w) => `Metal wt: ${w}g`,
    price: (w) => w * 123.4 * 1.1,
    priceType: "Live-rate",
    packWeight: (w) => 25 + w * 2,
    box: "10 × 8 × 3 cm",
    hsn: "7118",
  },
  {
    thumb: "sbar",
    prefix: "SB",
    weights: [50, 250, 500, 1000],
    name: (w) => `Silver Bar ${w}g`,
    category: "Bars",
    detailLine: "Silver · 999",
    metalLine: (w) => `Metal wt: ${w}g`,
    price: (w) => w * 123.4,
    priceType: "Live-rate",
    packWeight: (w) => 60 + w * 2,
    box: "15 × 8 × 4 cm",
    hsn: "7106",
  },
  {
    thumb: "gbar",
    prefix: "GB",
    weights: [5, 20, 50, 100],
    name: (w) => `Gold Bar ${w}g`,
    category: "Bars",
    detailLine: "Gold · 24K 999",
    metalLine: (w) => `Metal wt: ${w}g`,
    price: (w) => w * 11150,
    priceType: "Live-rate",
    packWeight: (w) => 70 + w * 3,
    box: "14 × 9 × 3 cm",
    hsn: "7108",
  },
  {
    thumb: "rud",
    prefix: "RD",
    weights: [1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12],
    name: (w) => `${w} Mukhi Rudraksha`,
    category: "Spiritual",
    detailLine: "Rudraksha",
    metalLine: (w) => `(${w} Mukhi)`,
    price: (w) => 300 + w * 90,
    priceType: "Fixed",
    packWeight: () => 20,
    box: "8 × 6 × 3 cm",
    hsn: "0602",
  },
  {
    thumb: "gem",
    prefix: "GM",
    weights: [0, 1, 2, 3, 4, 5],
    name: (w) => `${GEMS[w]} Loose Gemstone`,
    category: "Gemstones",
    detailLine: (w) => GEMS[w].split(" ")[0],
    metalLine: (w) => `Metal wt: ${GEMS[w].split(" ").pop()?.replace("ct", " ct")}`,
    price: (w) => 40000 + w * 18500,
    priceType: "Fixed",
    packWeight: () => 12,
    box: "6 × 5 × 3 cm",
    hsn: "7103",
  },
  {
    thumb: "gift",
    prefix: "GFT",
    weights: [0, 1, 2, 3, 4, 5],
    name: (w) => `Gift Box (${GIFTS[w]})`,
    category: "Gifting",
    detailLine: "Assorted items",
    metalLine: () => "(Non-metal)",
    price: (w) => 999 + w * 350,
    priceType: "Fixed",
    packWeight: () => 300,
    box: "20 × 15 × 7 cm",
    hsn: "4819",
  },
];

function buildCatalog(): ProductRow[] {
  const rows = [...SEED];
  for (let i = 0; i < 180; i += 1) {
    const family = FAMILIES[i % 7];
    const j = Math.floor(i / 7);
    const weight = family.weights[j % family.weights.length];
    const stock = ((i * 7 + j * 3) % 41) + 1;
    let documentation: ProductRow["documentation"] = "Ready";
    let box = family.box;
    let hsn = family.hsn;
    if (family.thumb === "gem" && i % 2 === 0) {
      documentation = "Needs certificate";
      box = "—";
    }
    if (family.thumb === "gift" && j % 3 === 0) hsn = "Missing";
    const draft = documentation !== "Ready" || hsn === "Missing" || i % 6 === 3;
    rows.push(
      P(
        family.name(weight),
        `BLW-${family.prefix}-${String(10 + i).padStart(3, "0")}`,
        family.category,
        typeof family.detailLine === "function" ? family.detailLine(weight) : family.detailLine,
        family.metalLine(weight),
        family.thumb,
        stock,
        Math.round(family.price(weight)),
        family.priceType,
        Math.round(family.packWeight(weight)),
        box,
        hsn,
        documentation,
        draft ? "Draft" : "Published",
      ),
    );
  }
  return rows;
}

export const PRODUCTS = buildCatalog();

export function needsAttention(product: ProductRow) {
  return product.documentation !== "Ready" || product.hsn === "Missing" || product.box === "—";
}

export function formatProductPrice(amount: number) {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}
