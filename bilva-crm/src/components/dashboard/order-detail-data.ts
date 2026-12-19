import { ORDERS } from "@/components/dashboard/orders-data";

export type OrderLineItem = {
  nameLines: string[];
  subtitle: string;
  sku: string;
  purity: string;
  weight: string;
  qty: number;
  unitPrice: string;
  lineTotal: string;
};

export type OrderHistoryEvent = {
  title: string;
  detail: string;
  at: string;
};

export type OrderDetail = {
  paymentMode?: "manual" | "simulation";
  deliveryMode?: string;
  returnRequestedAt?: string;
  id: string;
  date: string;
  paymentLabel: string;
  fulfilmentLabel: string;
  customer: {
    name: string;
    phone: string;
    email: string;
  };
  shippingAddress: string;
  shippingAddressLines: string[];
  pin: string;
  deliveryNotes: string;
  items: OrderLineItem[];
  payment: {
    subtotalLabel: string;
    subtotal: string;
    packaging: string;
    insurance: string;
    discount?: string;
    coupon?: string;
    totalPaid: string;
    statusTitle: string;
    statusDetail: string;
    transactionRef: string;
  };
  metalLock: {
    metal: string;
    purity: string;
    rateLockedAt: string;
    lockedOn: string;
  };
  kyc: {
    required: boolean;
    label: string;
    detail: string;
  };
  history: OrderHistoryEvent[];
  staffNote: {
    body: string;
    by: string;
    at: string;
  };
  internalActions: string[];
  delivery?: {
    byPartner: boolean;
    partnerName: string;
    trackingNumber: string;
    status: string;
    statusUrlConfigured: boolean;
    updatedAt: string | null;
  };
  courierName?: string | null;
  trackingNumber?: string | null;
  dispatchDate?: string | null;
  shippingService?: string | null;
  customerNote?: string | null;
};

export const DEMO_ORDER_DETAIL: OrderDetail = {
  id: "BLW102436",
  date: "27 Nov 2026",
  paymentLabel: "Paid",
  fulfilmentLabel: "Ready to pack",
  customer: {
    name: "Rohan Mehta",
    phone: "+91 98201 45678",
    email: "rohan.mehta@demo.com",
  },
  shippingAddress: "A-402, Lakeview Apartments, Bandra West, Mumbai, Maharashtra – 400050",
  shippingAddressLines: [
    "A-402, Lakeview Apartments,",
    "Bandra West,",
    "Mumbai, Maharashtra – 400050",
  ],
  pin: "400050",
  deliveryNotes: "Deliver during business hours\n(10:00 AM – 6:00 PM).",
  items: [
    {
      nameLines: ["Gold Lakshmi", "Coin"],
      subtitle: "(5 g)",
      sku: "DEMO-GC-005",
      purity: "24K\n(999)",
      weight: "5 g",
      qty: 1,
      unitPrice: "₹1,22,340",
      lineTotal: "₹1,22,340",
    },
  ],
  payment: {
    subtotalLabel: "Subtotal (1 item)",
    subtotal: "₹1,22,340",
    packaging: "₹150",
    insurance: "₹0",
    totalPaid: "₹1,22,490",
    statusTitle: "Payment verified – Paid",
    statusDetail: "Payment received and confirmed.",
    transactionRef: "DEMO-TXN-7845632109",
  },
  metalLock: {
    metal: "Gold",
    purity: "24K (999)",
    rateLockedAt: "₹12,234 per g",
    lockedOn: "27 Nov 2026, 10:24 AM",
  },
  kyc: {
    required: false,
    label: "Not required for this order",
    detail:
      "KYC is performed only where applicable, as per Bilva policy and regulatory requirements.",
  },
  history: [
    {
      title: "Order placed",
      detail: "Order BLW102436 created by customer.",
      at: "27 Nov 2026, 10:20 AM",
    },
    {
      title: "Payment verified",
      detail: "Payment of ₹1,22,490 received and confirmed.",
      at: "27 Nov 2026, 10:24 AM",
    },
    {
      title: "Ready to pack",
      detail: "Order reviewed and marked ready for packing.",
      at: "27 Nov 2026, 11:05 AM",
    },
  ],
  staffNote: {
    body: "DEMO: High-value order. Verified product, rate and payment. Ready for packing.",
    by: "Admin",
    at: "27 Nov 2026, 11:05 AM",
  },
  internalActions: [
    "Order and payment details reviewed",
    "Product and packaging requirements confirmed",
  ],
  delivery: {
    byPartner: false,
    partnerName: "",
    trackingNumber: "",
    status: "Ready to pack",
    statusUrlConfigured: false,
    updatedAt: null,
  },
};

const ORDER_DETAILS: Record<string, OrderDetail> = {
  [DEMO_ORDER_DETAIL.id]: DEMO_ORDER_DETAIL,
};

function buildFallbackDetail(id: string): OrderDetail | null {
  const row = ORDERS.find((order) => order.id === id);
  if (!row) return null;

  return {
    ...DEMO_ORDER_DETAIL,
    id: row.id,
    date: row.date,
    paymentLabel: row.payment,
    fulfilmentLabel: row.fulfilment,
    customer: {
      name: row.customer,
      phone: row.phone,
      email: `${row.customer.toLowerCase().replace(/\s+/g, ".")}@demo.com`,
    },
    items: [
      {
        nameLines: [row.item],
        subtitle: row.category,
        sku: `DEMO-${row.id.slice(-3)}`,
        purity: "—",
        weight: row.category.replace(/[()]/g, ""),
        qty: 1,
        unitPrice: `₹${row.total}`,
        lineTotal: `₹${row.total}`,
      },
    ],
    payment: {
      ...DEMO_ORDER_DETAIL.payment,
      subtotalLabel: "Subtotal (1 item)",
      subtotal: `₹${row.total}`,
      totalPaid: `₹${row.total}`,
      statusTitle:
        row.payment === "Paid" ? "Payment verified – Paid" : `Payment ${row.payment.toLowerCase()}`,
      statusDetail:
        row.payment === "Paid"
          ? "Payment received and confirmed."
          : "Awaiting payment confirmation.",
      transactionRef: `DEMO-TXN-${row.id.slice(-6)}`,
    },
    history: [
      {
        title: "Order placed",
        detail: `Order ${row.id} created by customer.`,
        at: `${row.date}, 10:20 AM`,
      },
      {
        title: row.payment === "Paid" ? "Payment verified" : "Payment pending",
        detail:
          row.payment === "Paid"
            ? `Payment of ₹${row.total} received and confirmed.`
            : "Payment has not been confirmed yet.",
        at: `${row.date}, 10:24 AM`,
      },
      {
        title: row.fulfilment,
        detail: `Order marked as ${row.fulfilment.toLowerCase()}.`,
        at: `${row.date}, 11:05 AM`,
      },
    ],
    staffNote: {
      body: `DEMO: Order ${row.id} for ${row.customer}.`,
      by: "Admin",
      at: `${row.date}, 11:05 AM`,
    },
  };
}

export function getOrderDetail(id: string): OrderDetail | null {
  return ORDER_DETAILS[id] ?? buildFallbackDetail(id);
}
