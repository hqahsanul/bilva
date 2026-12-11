export type CreateOrderCustomer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  verified: boolean;
};

export type CreateOrderProduct = {
  id: string;
  name: string;
  sku: string;
  tag: string;
  tagTone: "gold" | "silver";
  weight: string;
  purity: string;
  unitPrice: number;
  quantity: number;
};

export const CREATE_ORDER_STEPS = [
  { id: 1, label: "Customer & items" },
  { id: 2, label: "Delivery & payment" },
  { id: 3, label: "Review & create" },
] as const;

export const CREATE_ORDER_CUSTOMER: CreateOrderCustomer = {
  id: "cust-rohan",
  name: "Rohan Mehta",
  phone: "+91 98201 45678",
  email: "rohan.mehta@demo.com",
  verified: true,
};

export const CREATE_ORDER_PRODUCTS: CreateOrderProduct[] = [
  {
    id: "BLW-GC-005",
    name: "Gold Lakshmi Coin – 5 g",
    sku: "BLW-GC-005",
    tag: "Gold Coin",
    tagTone: "gold",
    weight: "5 g",
    purity: "24K\n(999)",
    unitPrice: 105000,
    quantity: 1,
  },
  {
    id: "BLW-SC-020",
    name: "Silver Blessing Coin – 20 g",
    sku: "BLW-SC-020",
    tag: "Silver Coin",
    tagTone: "silver",
    weight: "20 g",
    purity: "999",
    unitPrice: 17360,
    quantity: 1,
  },
];

export const CREATE_ORDER_PACKAGING = 150;
export const CREATE_ORDER_INSURANCE = 0;

export function formatInr(amount: number) {
  return `₹${amount.toLocaleString("en-IN")}`;
}
