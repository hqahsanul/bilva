export const ORDER_STATS = [
  { label: "All orders", value: "248", icon: "cart" as const },
  { label: "Needs action", value: "12", icon: "alert" as const },
  { label: "Ready to ship", value: "7", icon: "box" as const },
  { label: "Completed", value: "229", icon: "check" as const },
];

export type OrderTone = "ok" | "warn" | "bad";

export type OrderRow = {
  id: string;
  date: string;
  customer: string;
  phone: string;
  item: string;
  category: string;
  filterCategory: string;
  channel: string;
  total: string;
  payment: string;
  paymentTone: OrderTone;
  fulfilment: string;
  fulfilmentTone: OrderTone;
};

export const ORDERS: OrderRow[] = [
  {
    id: "BLW102436",
    date: "27 Nov 2026",
    customer: "Rohan Mehta",
    phone: "+91 98201 45678",
    item: "Gold Coin",
    category: "(5 g)",
    filterCategory: "Gold Coin",
    channel: "Website",
    total: "1,22,340",
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Packing",
    fulfilmentTone: "warn",
  },
  {
    id: "BLW102435",
    date: "27 Nov 2026",
    customer: "Anita Desai",
    phone: "+91 98765 43210",
    item: "Silver Bar",
    category: "(100 g)",
    filterCategory: "Silver Bar",
    channel: "Store",
    total: "11,890",
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Packing",
    fulfilmentTone: "warn",
  },
  {
    id: "BLW102434",
    date: "26 Nov 2026",
    customer: "Vikram Iyer",
    phone: "+91 98920 11223",
    item: "Rudraksha",
    category: "(5 Mukhi)",
    filterCategory: "Rudraksha",
    channel: "WhatsApp",
    total: "2,540",
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Packing",
    fulfilmentTone: "warn",
  },
  {
    id: "BLW102433",
    date: "26 Nov 2026",
    customer: "Neha Kulkarni",
    phone: "+91 98112 33445",
    item: "Ruby Gemstone",
    category: "(Loose Stone)",
    filterCategory: "Gemstone",
    channel: "Website",
    total: "76,800",
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Delivered",
    fulfilmentTone: "ok",
  },
  {
    id: "BLW102432",
    date: "24 Nov 2026",
    customer: "Suresh Gowda",
    phone: "+91 99660 77889",
    item: "Gold Bar",
    category: "(10 g)",
    filterCategory: "Gold Coin",
    channel: "Corporate",
    total: "1,23,450",
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Shipped",
    fulfilmentTone: "ok",
  },
  {
    id: "BLW102431",
    date: "23 Nov 2026",
    customer: "Meera Shah",
    phone: "+91 98234 55667",
    item: "Gifting Box",
    category: "(Assorted)",
    filterCategory: "Gifting Box",
    channel: "WhatsApp",
    total: "4,990",
    payment: "Failed",
    paymentTone: "bad",
    fulfilment: "New",
    fulfilmentTone: "warn",
  },
  {
    id: "BLW102430",
    date: "21 Nov 2026",
    customer: "Arun Prakash",
    phone: "+91 98807 66554",
    item: "Silver Coin",
    category: "(50 g)",
    filterCategory: "Silver Bar",
    channel: "Store",
    total: "5,940",
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Packing",
    fulfilmentTone: "ok",
  },
  {
    id: "BLW102429",
    date: "20 Nov 2026",
    customer: "Lakshmi Nair",
    phone: "+91 98901 22334",
    item: "Sapphire",
    category: "(Loose Stone)",
    filterCategory: "Gemstone",
    channel: "Website",
    total: "49,300",
    payment: "Paid",
    paymentTone: "ok",
    fulfilment: "Shipped",
    fulfilmentTone: "ok",
  },
];

export const ORDER_PROCESS_STEPS = [
  {
    step: "1",
    title: "Open order",
    detail: "Click “View” to see order details.",
  },
  {
    step: "2",
    title: "Confirm payment",
    detail: "Verify or update payment status.",
  },
  {
    step: "3",
    title: "Prepare shipment",
    detail: "Pack the items and mark as “Shipped”.",
  },
] as const;
