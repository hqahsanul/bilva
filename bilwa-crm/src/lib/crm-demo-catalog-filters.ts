import type { CatalogFilterGroup } from "@/lib/crm-api";

/** Static catalog filters for CRM demo mode (mirrors backend seed). */
export const DEMO_CATALOG_FILTERS: CatalogFilterGroup[] = [
  {
    "id": "fg_gifting_occasion",
    "surface": "gifting",
    "key": "occasion",
    "label": "Occasion",
    "type": "multi",
    "sortOrder": 0,
    "enabled": true,
    "options": [
      {
        "id": "birthday",
        "label": "Birthday",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "wedding",
        "label": "Wedding",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "festivals",
        "label": "Festivals",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "milestones",
        "label": "Milestones",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "blessings",
        "label": "Blessings",
        "sortOrder": 5,
        "enabled": true
      },
      {
        "id": "client-gifting",
        "label": "Client gifting",
        "sortOrder": 6,
        "enabled": true
      },
      {
        "id": "corporate",
        "label": "Corporate",
        "sortOrder": 7,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_gifting_recipient",
    "surface": "gifting",
    "key": "recipient",
    "label": "Recipient",
    "type": "multi",
    "sortOrder": 1,
    "enabled": true,
    "options": [
      {
        "id": "family",
        "label": "Family",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "friends",
        "label": "Friends",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "colleagues",
        "label": "Colleagues",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "clients",
        "label": "Clients",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "leadership",
        "label": "Leadership",
        "sortOrder": 5,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_gifting_budget",
    "surface": "gifting",
    "key": "budget",
    "label": "Budget",
    "type": "multi",
    "sortOrder": 2,
    "enabled": true,
    "options": [
      {
        "id": "under-10-000",
        "label": "Under ₹10,000",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "10-000-20-000",
        "label": "₹10,000–₹20,000",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "20-000",
        "label": "₹20,000+",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "custom-quote",
        "label": "Custom quote",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_gifting_type",
    "surface": "gifting",
    "key": "type",
    "label": "Metal / type",
    "type": "multi",
    "sortOrder": 3,
    "enabled": true,
    "options": [
      {
        "id": "gold-coin",
        "label": "Gold coin",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "silver-coin",
        "label": "Silver coin",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "silver-bar",
        "label": "Silver bar",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "gift-set",
        "label": "Gift set",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "mixed-metals",
        "label": "Mixed metals",
        "sortOrder": 5,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_gifting_availability",
    "surface": "gifting",
    "key": "availability",
    "label": "Availability",
    "type": "multi",
    "sortOrder": 4,
    "enabled": true,
    "options": [
      {
        "id": "ready-to-gift",
        "label": "Ready to gift",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "made-to-order",
        "label": "Made to order",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "enquiry-only",
        "label": "Enquiry only",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_corporate_occasion",
    "surface": "corporate",
    "key": "occasion",
    "label": "Occasion",
    "type": "multi",
    "sortOrder": 0,
    "enabled": true,
    "options": [
      {
        "id": "client-gifting",
        "label": "Client gifting",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "employee-rewards",
        "label": "Employee rewards",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "festive-gifting",
        "label": "Festive gifting",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "weddings",
        "label": "Weddings",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "milestones",
        "label": "Milestones",
        "sortOrder": 5,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_corporate_type",
    "surface": "corporate",
    "key": "type",
    "label": "Product type",
    "type": "multi",
    "sortOrder": 1,
    "enabled": true,
    "options": [
      {
        "id": "gold-coin",
        "label": "Gold coin",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "silver-coin",
        "label": "Silver coin",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "silver-bar",
        "label": "Silver bar",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "gift-set",
        "label": "Gift set",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "rudraksh",
        "label": "Rudraksh",
        "sortOrder": 5,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_corporate_quantity",
    "surface": "corporate",
    "key": "quantity",
    "label": "Quantity",
    "type": "multi",
    "sortOrder": 2,
    "enabled": true,
    "options": [
      {
        "id": "under-50-units",
        "label": "Under 50 units",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "50-100-units",
        "label": "50–100 units",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "100-250-units",
        "label": "100–250 units",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "250-units",
        "label": "250+ units",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_corporate_budget",
    "surface": "corporate",
    "key": "budget",
    "label": "Budget per gift",
    "type": "multi",
    "sortOrder": 3,
    "enabled": true,
    "options": [
      {
        "id": "under-5-000",
        "label": "Under ₹5,000",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "5-000-10-000",
        "label": "₹5,000–₹10,000",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "10-000-20-000",
        "label": "₹10,000–₹20,000",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "custom-quote",
        "label": "Custom quote",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_corporate_presentation",
    "surface": "corporate",
    "key": "presentation",
    "label": "Presentation",
    "type": "multi",
    "sortOrder": 4,
    "enabled": true,
    "options": [
      {
        "id": "gift-box",
        "label": "Gift box",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "velvet-case",
        "label": "Velvet case",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "gift-set-packaging",
        "label": "Gift set packaging",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_corporate_availability",
    "surface": "corporate",
    "key": "availability",
    "label": "Availability",
    "type": "multi",
    "sortOrder": 5,
    "enabled": true,
    "options": [
      {
        "id": "ready-to-gift",
        "label": "Ready to gift",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "made-to-order",
        "label": "Made to order",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "enquiry-only",
        "label": "Enquiry only",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_coins_bars_weight",
    "surface": "coins-bars",
    "key": "weight",
    "label": "Weight",
    "type": "multi",
    "sortOrder": 0,
    "enabled": true,
    "options": [
      {
        "id": "1-10-g",
        "label": "1–10 g",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "under-10-g",
        "label": "Under 10 g",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "10-50-g",
        "label": "10–50 g",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "50-100-g",
        "label": "50–100 g",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "100-g-above",
        "label": "100 g & above",
        "sortOrder": 5,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_coins_bars_purity",
    "surface": "coins-bars",
    "key": "purity",
    "label": "Purity",
    "type": "multi",
    "sortOrder": 1,
    "enabled": true,
    "options": [
      {
        "id": "24k-999",
        "label": "24K (999)",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "999-silver",
        "label": "999 silver",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "22k-916",
        "label": "22K (916)",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_coins_bars_price",
    "surface": "coins-bars",
    "key": "price",
    "label": "Price range",
    "type": "multi",
    "sortOrder": 2,
    "enabled": true,
    "options": [
      {
        "id": "under-10-000",
        "label": "Under ₹10,000",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "10-000-25-000",
        "label": "₹10,000–₹25,000",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "25-000-50-000",
        "label": "₹25,000–₹50,000",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "50-000-above",
        "label": "₹50,000 & above",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_coins_bars_format",
    "surface": "coins-bars",
    "key": "format",
    "label": "Format",
    "type": "multi",
    "sortOrder": 3,
    "enabled": true,
    "options": [
      {
        "id": "coins",
        "label": "Coins",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "bars",
        "label": "Bars",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "gift-sets",
        "label": "Gift Sets",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_coins_bars_design",
    "surface": "coins-bars",
    "key": "design",
    "label": "Design",
    "type": "multi",
    "sortOrder": 4,
    "enabled": true,
    "options": [
      {
        "id": "bilva-leaf",
        "label": "Bilva Leaf",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "lotus",
        "label": "Lotus",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "peacock",
        "label": "Peacock",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "tree-of-life",
        "label": "Tree of Life",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "lakshmi-ganesha",
        "label": "Lakshmi / Ganesha",
        "sortOrder": 5,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_coins_bars_availability",
    "surface": "coins-bars",
    "key": "availability",
    "label": "Availability",
    "type": "multi",
    "sortOrder": 5,
    "enabled": true,
    "options": [
      {
        "id": "in-stock",
        "label": "In stock",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "ready-to-ship",
        "label": "Ready to ship",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "made-to-order",
        "label": "Made to order",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_silver_coins_bars_weight",
    "surface": "silver-coins-bars",
    "key": "weight",
    "label": "Weight",
    "type": "multi",
    "sortOrder": 0,
    "enabled": true,
    "options": [
      {
        "id": "under-10-g",
        "label": "Under 10 g",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "10-50-g",
        "label": "10–50 g",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "50-100-g",
        "label": "50–100 g",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "100-g-above",
        "label": "100 g & above",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_silver_coins_bars_purity",
    "surface": "silver-coins-bars",
    "key": "purity",
    "label": "Purity",
    "type": "multi",
    "sortOrder": 1,
    "enabled": true,
    "options": [
      {
        "id": "999-fine-silver",
        "label": "999 fine silver",
        "sortOrder": 1,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_silver_coins_bars_price",
    "surface": "silver-coins-bars",
    "key": "price",
    "label": "Price range",
    "type": "multi",
    "sortOrder": 2,
    "enabled": true,
    "options": [
      {
        "id": "under-5-000",
        "label": "Under ₹5,000",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "5-000-15-000",
        "label": "₹5,000–₹15,000",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "15-000-40-000",
        "label": "₹15,000–₹40,000",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "40-000-above",
        "label": "₹40,000 & above",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_silver_coins_bars_format",
    "surface": "silver-coins-bars",
    "key": "format",
    "label": "Format",
    "type": "multi",
    "sortOrder": 3,
    "enabled": true,
    "options": [
      {
        "id": "coins",
        "label": "Coins",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "bars",
        "label": "Bars",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "gift-sets",
        "label": "Gift Sets",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_silver_coins_bars_availability",
    "surface": "silver-coins-bars",
    "key": "availability",
    "label": "Availability",
    "type": "multi",
    "sortOrder": 4,
    "enabled": true,
    "options": [
      {
        "id": "in-stock",
        "label": "In stock",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "ready-to-ship",
        "label": "Ready to ship",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "made-to-order",
        "label": "Made to order",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_search_metal",
    "surface": "search",
    "key": "metal",
    "label": "Metal",
    "type": "multi",
    "sortOrder": 0,
    "enabled": true,
    "options": [
      {
        "id": "gold",
        "label": "Gold",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "silver",
        "label": "Silver",
        "sortOrder": 2,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_search_purity",
    "surface": "search",
    "key": "purity",
    "label": "Purity",
    "type": "multi",
    "sortOrder": 1,
    "enabled": true,
    "options": [
      {
        "id": "24k-999",
        "label": "24K (999)",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "999-silver",
        "label": "999 silver",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "22k-916",
        "label": "22K (916)",
        "sortOrder": 3,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_search_weight",
    "surface": "search",
    "key": "weight",
    "label": "Weight",
    "type": "multi",
    "sortOrder": 2,
    "enabled": true,
    "options": [
      {
        "id": "under-10-g",
        "label": "Under 10 g",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "10-50-g",
        "label": "10–50 g",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "50-100-g",
        "label": "50–100 g",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "100-g-above",
        "label": "100 g & above",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_search_occasion",
    "surface": "search",
    "key": "occasion",
    "label": "Occasion",
    "type": "multi",
    "sortOrder": 3,
    "enabled": true,
    "options": [
      {
        "id": "wedding",
        "label": "Wedding",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "housewarming",
        "label": "Housewarming",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "anniversary",
        "label": "Anniversary",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "new-beginning",
        "label": "New beginning",
        "sortOrder": 4,
        "enabled": true
      },
      {
        "id": "festive",
        "label": "Festive",
        "sortOrder": 5,
        "enabled": true
      }
    ]
  },
  {
    "id": "fg_search_price",
    "surface": "search",
    "key": "price",
    "label": "Price",
    "type": "multi",
    "sortOrder": 4,
    "enabled": true,
    "options": [
      {
        "id": "under-10-000",
        "label": "Under ₹10,000",
        "sortOrder": 1,
        "enabled": true
      },
      {
        "id": "10-000-25-000",
        "label": "₹10,000–₹25,000",
        "sortOrder": 2,
        "enabled": true
      },
      {
        "id": "25-000-50-000",
        "label": "₹25,000–₹50,000",
        "sortOrder": 3,
        "enabled": true
      },
      {
        "id": "50-000-above",
        "label": "₹50,000 & above",
        "sortOrder": 4,
        "enabled": true
      }
    ]
  }
];
