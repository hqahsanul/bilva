import type { BILVA_FILTER_SURFACES } from "../models/bilva-catalog-filter.model.js";

type Surface = (typeof BILVA_FILTER_SURFACES)[number];

export type DefaultFilterGroup = {
  surface: Surface;
  key: string;
  label: string;
  type?: "checkbox" | "radio" | "color";
  note?: string;
  sortOrder: number;
  options: Array<{ optionId: string; label: string; color?: string; sortOrder: number }>;
};

function optionId(label: string) {
  return label
    .toLowerCase()
    .replace(/₹/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function opts(labels: string[]) {
  return labels.map((label, i) => ({ optionId: optionId(label), label, sortOrder: i }));
}

function swatches(items: Array<[label: string, color: string]>) {
  return items.map(([label, color], i) => ({ optionId: optionId(label), label, color, sortOrder: i }));
}

export const CATALOG_FILTER_DEFAULTS: DefaultFilterGroup[] = [
  {
    surface: "gifting",
    key: "occasion",
    label: "Occasion",
    sortOrder: 0,
    options: opts([
      "Birthday",
      "Wedding",
      "Festivals",
      "Milestones",
      "Blessings",
      "Client gifting",
      "Corporate",
    ]),
  },
  {
    surface: "gifting",
    key: "recipient",
    label: "Recipient",
    sortOrder: 1,
    options: opts(["Family", "Friends", "Colleagues", "Clients", "Leadership"]),
  },
  {
    surface: "gifting",
    key: "budget",
    label: "Budget",
    sortOrder: 2,
    options: opts(["Under ₹10,000", "₹10,000–₹20,000", "₹20,000+", "Custom quote"]),
  },
  {
    surface: "gifting",
    key: "type",
    label: "Metal / type",
    sortOrder: 3,
    options: opts(["Gold coin", "Silver coin", "Silver bar", "Gift set", "Mixed metals"]),
  },
  {
    surface: "gifting",
    key: "availability",
    label: "Availability",
    sortOrder: 4,
    options: opts(["Ready to gift", "Made to order", "Enquiry only"]),
  },

  {
    surface: "corporate",
    key: "occasion",
    label: "Occasion",
    sortOrder: 0,
    options: opts([
      "Client gifting",
      "Employee rewards",
      "Festive gifting",
      "Weddings",
      "Milestones",
    ]),
  },
  {
    surface: "corporate",
    key: "type",
    label: "Product type",
    sortOrder: 1,
    options: opts(["Gold coin", "Silver coin", "Silver bar", "Gift set", "Rudraksh"]),
  },
  {
    surface: "corporate",
    key: "quantity",
    label: "Quantity",
    sortOrder: 2,
    options: opts(["Under 50 units", "50–100 units", "100–250 units", "250+ units"]),
  },
  {
    surface: "corporate",
    key: "budget",
    label: "Budget per gift",
    sortOrder: 3,
    options: opts(["Under ₹5,000", "₹5,000–₹10,000", "₹10,000–₹20,000", "Custom quote"]),
  },
  {
    surface: "corporate",
    key: "presentation",
    label: "Presentation",
    sortOrder: 4,
    options: opts(["Gift box", "Velvet case", "Gift set packaging"]),
  },
  {
    surface: "corporate",
    key: "availability",
    label: "Availability",
    sortOrder: 5,
    options: opts(["Ready to gift", "Made to order", "Enquiry only"]),
  },

  {
    surface: "coins-bars",
    key: "weight",
    label: "Weight",
    sortOrder: 0,
    options: opts(["1–10 g", "Under 10 g", "10–50 g", "50–100 g", "100 g & above"]),
  },
  {
    surface: "coins-bars",
    key: "purity",
    label: "Purity",
    sortOrder: 1,
    options: opts(["24K (999)", "999 silver", "22K (916)"]),
  },
  {
    surface: "coins-bars",
    key: "price",
    label: "Price range",
    sortOrder: 2,
    options: opts(["Under ₹10,000", "₹10,000–₹25,000", "₹25,000–₹50,000", "₹50,000 & above"]),
  },
  {
    surface: "coins-bars",
    key: "format",
    label: "Format",
    sortOrder: 3,
    options: opts(["Coins", "Bars", "Gift Sets"]),
  },
  {
    surface: "coins-bars",
    key: "design",
    label: "Design",
    sortOrder: 4,
    options: opts(["Bilva Leaf", "Lotus", "Peacock", "Tree of Life", "Lakshmi / Ganesha"]),
  },
  {
    surface: "coins-bars",
    key: "availability",
    label: "Availability",
    sortOrder: 5,
    options: opts(["In stock", "Ready to ship", "Made to order"]),
  },

  {
    surface: "silver-coins-bars",
    key: "weight",
    label: "Weight",
    sortOrder: 0,
    options: opts(["Under 10 g", "10–50 g", "50–100 g", "100 g & above"]),
  },
  {
    surface: "silver-coins-bars",
    key: "purity",
    label: "Purity",
    sortOrder: 1,
    options: opts(["999 fine silver"]),
  },
  {
    surface: "silver-coins-bars",
    key: "price",
    label: "Price range",
    sortOrder: 2,
    options: opts(["Under ₹5,000", "₹5,000–₹15,000", "₹15,000–₹40,000", "₹40,000 & above"]),
  },
  {
    surface: "silver-coins-bars",
    key: "format",
    label: "Format",
    sortOrder: 3,
    options: opts(["Coins", "Bars", "Gift Sets"]),
  },
  {
    surface: "silver-coins-bars",
    key: "availability",
    label: "Availability",
    sortOrder: 4,
    options: opts(["In stock", "Ready to ship", "Made to order"]),
  },

  {
    surface: "search",
    key: "metal",
    label: "Metal",
    sortOrder: 0,
    options: opts(["Gold", "Silver"]),
  },
  {
    surface: "search",
    key: "purity",
    label: "Purity",
    sortOrder: 1,
    options: opts(["24K (999)", "999 silver", "22K (916)"]),
  },
  {
    surface: "search",
    key: "weight",
    label: "Weight",
    sortOrder: 2,
    options: opts(["Under 10 g", "10–50 g", "50–100 g", "100 g & above"]),
  },
  {
    surface: "search",
    key: "occasion",
    label: "Occasion",
    sortOrder: 3,
    options: opts(["Wedding", "Housewarming", "Anniversary", "New beginning", "Festive"]),
  },
  {
    surface: "search",
    key: "price",
    label: "Price",
    sortOrder: 4,
    options: opts(["Under ₹10,000", "₹10,000–₹25,000", "₹25,000–₹50,000", "₹50,000 & above"]),
  },

  {
    surface: "gemstones",
    key: "colour",
    label: "Colour",
    type: "color",
    sortOrder: 0,
    options: swatches([
      ["Green", "#0F6B48"],
      ["Blue", "#1D68B3"],
      ["Pink & red", "#C24864"],
      ["Purple", "#7E5B9B"],
      ["Warm tones", "#D49D42"],
    ]),
  },
  {
    surface: "gemstones",
    key: "stone-type",
    label: "Stone type",
    sortOrder: 1,
    options: opts(["Emerald", "Blue Sapphire", "Ruby", "Yellow Sapphire", "Cat's Eye", "Hessonite"]),
  },
  {
    surface: "gemstones",
    key: "shape",
    label: "Shape",
    sortOrder: 2,
    options: opts(["Oval", "Cushion", "Round", "Octagon", "Pear"]),
  },
  {
    surface: "gemstones",
    key: "carat",
    label: "Carat weight",
    sortOrder: 3,
    options: opts(["Under 2 ct", "2–4 ct", "4–7 ct", "7 ct & above"]),
  },
  {
    surface: "gemstones",
    key: "price",
    label: "Price range",
    sortOrder: 4,
    options: opts(["Under ₹25,000", "₹25,000–₹50,000", "₹50,000–₹1,00,000", "₹1,00,000 & above"]),
  },
  {
    surface: "gemstones",
    key: "availability",
    label: "Availability",
    sortOrder: 5,
    options: opts(["In stock", "Certified Vedic", "Rare single-origin"]),
  },

  {
    surface: "rudraksh",
    key: "mukhi",
    label: "Mukhi",
    sortOrder: 0,
    options: opts(["1–4 Mukhi", "5 Mukhi", "6–9 Mukhi", "10+ Mukhi"]),
  },
  {
    surface: "rudraksh",
    key: "form",
    label: "Form",
    sortOrder: 1,
    options: opts(["Mala", "Bracelet", "Single Bead Pendant", "Collector Bead"]),
  },
  {
    surface: "rudraksh",
    key: "bead-size",
    label: "Bead size",
    sortOrder: 2,
    options: opts([
      "Small (6–8 mm)",
      "Medium (10–14 mm)",
      "Large (16–20 mm)",
      "Collector (22+ mm)",
    ]),
  },
  {
    surface: "rudraksh",
    key: "price",
    label: "Price range",
    sortOrder: 3,
    options: opts(["Under ₹3,000", "₹3,000–₹10,000", "₹10,000–₹25,000", "₹25,000 & above"]),
  },
  {
    surface: "rudraksh",
    key: "availability",
    label: "Availability",
    sortOrder: 4,
    options: opts(["In stock", "Certified origin", "Nepali natural"]),
  },

  {
    surface: "best-sellers",
    key: "category",
    label: "Category",
    sortOrder: 0,
    options: opts(["Gold", "Silver", "Rudraksh", "Gift sets"]),
  },
  {
    surface: "best-sellers",
    key: "format",
    label: "Format",
    sortOrder: 1,
    options: opts(["Coins", "Bars", "Bracelet", "Mala"]),
  },
  {
    surface: "best-sellers",
    key: "price",
    label: "Price range",
    sortOrder: 2,
    options: opts(["Under ₹5,000", "₹5,000–₹25,000", "₹25,000–₹50,000", "₹50,000 & above"]),
  },
  {
    surface: "best-sellers",
    key: "availability",
    label: "Availability",
    sortOrder: 3,
    options: opts(["In stock", "Ready to ship", "Gift ready"]),
  },

  {
    surface: "signature",
    key: "metal",
    label: "Metal",
    sortOrder: 0,
    options: opts(["Gold", "Silver", "Mixed / gift set"]),
  },
  {
    surface: "signature",
    key: "format",
    label: "Format",
    sortOrder: 1,
    options: opts(["Coins", "Bars", "Gift sets"]),
  },
  {
    surface: "signature",
    key: "weight",
    label: "Weight",
    sortOrder: 2,
    options: opts(["Under 1 g", "1–5 g", "5–10 g", "10 g & above"]),
  },
  {
    surface: "signature",
    key: "price",
    label: "Price range",
    sortOrder: 3,
    options: opts(["Under ₹10,000", "₹10,000–₹25,000", "₹25,000–₹75,000", "₹75,000 & above"]),
  },
  {
    surface: "signature",
    key: "availability",
    label: "Availability",
    sortOrder: 4,
    options: opts(["In stock", "Ready to ship", "Gift ready"]),
  },
];
