export const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "home" },
  { label: "Orders", href: "/orders", icon: "cart" },
  { label: "Products", href: "/products", icon: "box" },
  { label: "Inventory", href: "/inventory", icon: "layers" },
  { label: "Categories", href: "/categories", icon: "tag" },
  { label: "Landing filters", href: "/filters", icon: "filter" },
  { label: "Site content", href: "/site-content", icon: "layers" },
  { label: "Media library", href: "/media", icon: "image" },
  { label: "Certificates", href: "/certificates", icon: "cert" },
  { label: "Metal Rates", href: "/metal-rates", icon: "bars" },
  { label: "Customers", href: "/customers", icon: "users" },
  { label: "Corporate Enquiries", href: "/enquiries", icon: "building", small: true },
  { label: "Offers", href: "/offers", icon: "ticket" },
  { label: "Invoices", href: "/invoices", icon: "file" },
  { label: "Support", href: "/support", icon: "headset" },
  { label: "Gold Vault", href: "/vault", icon: "coins" },
  { label: "Loyalty", href: "/loyalty", icon: "gift" },
  { label: "Campaigns", href: "/campaigns", icon: "megaphone" },
  { label: "Quotes", href: "/quotes", icon: "clipboard" },
  { label: "Production", href: "/production", icon: "factory" },
  { label: "Approvals", href: "/approvals", icon: "check" },
  { label: "Insights", href: "/insights", icon: "spark" },
  { label: "Shipping", href: "/shipping", icon: "truck" },
  { label: "Settings", href: "/settings", icon: "settings" },
] as const;

export const KPI_CARDS = [
  {
    label: "Orders today",
    value: "18",
    delta: "+12%",
    deltaLabel: "vs yesterday",
    trend: "up" as const,
    tone: "positive" as const,
    spark: [22, 18, 20, 12, 16, 14, 10, 12, 8],
  },
  {
    label: "Revenue today",
    value: "₹2.46L",
    delta: "+18%",
    deltaLabel: "vs yesterday",
    trend: "up" as const,
    tone: "positive" as const,
    spark: [22, 18, 20, 12, 16, 14, 10, 12, 8],
  },
  {
    label: "Pending fulfillment",
    value: "7",
    delta: "+2",
    deltaLabel: "vs yesterday",
    trend: "up" as const,
    tone: "amber" as const,
    spark: [22, 18, 20, 12, 16, 14, 10, 12, 8],
  },
  {
    label: "Items needing attention",
    value: "4",
    delta: "−2",
    deltaLabel: "vs yesterday",
    trend: "down" as const,
    tone: "negative" as const,
    spark: [10, 8, 14, 10, 12, 6, 8, 12, 6, 12, 16, 10, 6],
  },
];

export const CHART_DAYS = [
  { day: "9 Nov", orders: 12, revenue: 1.62 },
  { day: "10 Nov", orders: 14, revenue: 1.78 },
  { day: "11 Nov", orders: 16, revenue: 2.05 },
  { day: "12 Nov", orders: 17, revenue: 2.12 },
  { day: "13 Nov", orders: 21, revenue: 2.38 },
  { day: "14 Nov", orders: 20, revenue: 2.28 },
  { day: "15 Nov", orders: 18, revenue: 2.46 },
];

export const ACTION_ITEMS = [
  {
    title: "3 orders to dispatch",
    detail: "Packed and ready for shipment.",
    href: "#",
    cta: "Dispatch now",
    tone: "positive" as const,
  },
  {
    title: "Gold rate delayed",
    detail: "Last update: 14 Nov 2026, 6:12 PM.",
    href: "#",
    cta: "Update rate",
    tone: "amber" as const,
  },
  {
    title: "2 certificates to review",
    detail: "Pending verification and approval.",
    href: "#",
    cta: "Review now",
    tone: "positive" as const,
  },
];

export const RECENT_ORDERS = [
  {
    id: "BLW102436",
    customer: "Rohan Mehta",
    item: "Gold Coin (10 g)",
    amount: "₹1,22,340",
    status: "Packed" as const,
  },
  {
    id: "BLW102435",
    customer: "Anita Desai",
    item: "Rudraksha (5 Mukhi)",
    amount: "₹1,899",
    status: "Pending" as const,
  },
  {
    id: "BLW102434",
    customer: "Vikram Iyer",
    item: "Silver Bar (100 g)",
    amount: "₹12,540",
    status: "Shipped" as const,
  },
  {
    id: "BLW102433",
    customer: "Neha Kulkarni",
    item: "Loose Gemstone (Ruby, 5.2 ct)",
    amount: "₹76,800",
    status: "Packed" as const,
  },
  {
    id: "BLW102432",
    customer: "Suresh Gowda",
    item: "Coloured Stone (Blue Sapphire, 3.1 ct)",
    amount: "₹49,300",
    status: "Shipped" as const,
  },
];

export const FULFILLMENT = [
  { label: "Pending", value: 15, count: "7 (15%)", color: "#f0a410" },
  { label: "Packed", value: 30, count: "14 (30%)", color: "#5aaf2e" },
  { label: "Shipped", value: 55, count: "27 (55%)", color: "#0f5a22" },
];

export const INVENTORY_WATCH = [
  { item: "Gold Coin (10 g)", available: 24, status: "Low stock" as const },
  { item: "Silver Bar (100 g)", available: 38, status: "OK" as const },
  { item: "Rudraksha (5 Mukhi)", available: 16, status: "Low stock" as const },
];

export const QUICK_ACTIONS = [
  { label: "Add product", href: "/products", icon: "box" },
  { label: "Create order", href: "/orders/create", icon: "cart" },
  { label: "Upload certificate", href: "/certificates", icon: "award" },
  { label: "View enquiries", href: "/enquiries", icon: "message" },
] as const;
