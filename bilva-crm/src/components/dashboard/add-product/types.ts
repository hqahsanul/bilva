export function documentSlotsForProduct(product: {
  metal?: string | null;
  productType?: string | null;
  category?: string | null;
}) {
  const blob = `${product.metal ?? ""} ${product.productType ?? ""} ${product.category ?? ""}`.toLowerCase();
  if (/rudrak|mukhi/.test(blob)) return ["Microscopy details", "Bead-specific report", "Care guide"];
  if (/corporate/.test(blob)) return ["Product certificate", "Presentation specification", "Fulfilment terms"];
  if (/gift/.test(blob)) return ["Product certificate", "Presentation details", "Delivery terms"];
  if (/gem|sapphire|ruby|emerald|stone/.test(blob) && !/gold|silver/.test(blob)) {
    return ["Gem identification", "Treatment disclosure", "Stone specifications"];
  }
  if (/silver/.test(blob)) return ["Assay report", "Authenticity note", "Product certificate"];
  if (/gold/.test(blob)) return ["Purity assay report", "Hallmark / authentication", "Product certificate"];
  return ["Product details", "Care guide", "Delivery terms"];
}

export type WizardMetal = "Gold" | "Silver";
export type SaleMode = "schedule" | "immediate";
export type DocStatus = "Pending" | "Verified" | "Ready";

export type ProductPhoto = {
  url: string;
  caption?: string;
  isCover: boolean;
  sortOrder: number;
};

export type ProductDocument = {
  name: string;
  url?: string | null;
  status: DocStatus;
};

export type PricingBreakdown = {
  baseMetalValue: number;
  convenienceFee: number;
  packagingFee: number;
  insuranceInMrp: number;
  shippingFee: number;
  taxableSubtotal: number;
  gst: number;
  gstPercent: number;
  mrp: number;
  discountPercent: number;
  discountAmount: number;
  sellingPrice: number;
};

export type ProductReadiness = {
  basics: boolean;
  details: boolean;
  pricing: boolean;
  photos: boolean;
  certificatesWarning: boolean;
};

export type WizardProduct = {
  id: string;
  sku: string;
  name: string;
  metal: WizardMetal;
  productType: string;
  collection?: string | null;
  shortDescription?: string | null;
  tags: string[];
  featuredOnStorefront: boolean;
  category: string;
  detailLine: string;
  metalLine: string;
  thumb: string;
  purity?: string | null;
  metalWeightG?: number | null;
  finish?: string | null;
  design?: string | null;
  shape?: string | null;
  hsn?: string;
  hallmarkRef?: string | null;
  stock: number;
  lowStockAt: number;
  inStock: boolean;
  packWeight: number;
  packLengthCm?: number | null;
  packWidthCm?: number | null;
  packHeightCm?: number | null;
  box?: string | null;
  convenienceFee: number;
  packagingFee: number;
  insuranceCost: number;
  insuranceCoveredByBilva: boolean;
  shippingFee: number;
  saleEnabled: boolean;
  discountPercent: number;
  saleStarts?: string | null;
  saleEnds?: string | null;
  saleMode: SaleMode;
  metalRatePerGram?: number | null;
  gstPercent: number;
  price: number;
  priceType: string;
  photos: ProductPhoto[];
  documents: ProductDocument[];
  showCertificateOnPage: boolean;
  publishTo?: string | null;
  visibleInSearch: boolean;
  documentation: string;
  status: "Draft" | "Published" | string;
  wizardStep: number;
  pricing?: PricingBreakdown | null;
  readiness?: ProductReadiness | null;
};

/** Category codes used in auto SKUs: BLW-{CODE}-{NNN} */
export const PRODUCT_TYPE_SKU_CODES: Record<string, string> = {
  "Gold coin": "GC",
  "Gold bar": "GB",
  "Gold jewellery": "GJ",
  "Silver coin": "SC",
  "Silver bar": "SB",
  "Silver articles": "SA",
};

export function skuPrefixForProductType(productType: string) {
  const code =
    PRODUCT_TYPE_SKU_CODES[productType] ||
    productType
      .split(/\s+/)
      .map((w) => w[0] || "")
      .join("")
      .toUpperCase()
      .slice(0, 3) ||
    "PR";
  return `BLW-${code}-`;
}

export const PURITIES: Record<WizardMetal, string[]> = {
  Gold: ["24K (999)", "22K (916)", "18K (750)"],
  Silver: ["999", "925"],
};

export const FINISHES = ["Proof-like", "Brilliant uncirculated", "Matte", "Antique"];
export const DESIGNS = ["Lakshmi", "Ganesha", "Ashoka", "Custom"];
export const SHAPES = ["Round", "Rectangle", "Square", "Oval"];

export const WIZARD_STEPS = [
  { n: 1, label: "Basic information", short: "Basics" },
  { n: 2, label: "Product details", short: "Details" },
  { n: 3, label: "Pricing", short: "Pricing" },
  { n: 4, label: "Photos & publish", short: "Photos & publish" },
] as const;

export function formatInr(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatInrPlain(n: number) {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}
