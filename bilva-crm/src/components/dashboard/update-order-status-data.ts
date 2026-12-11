import { getOrderDetail, type OrderDetail } from "@/components/dashboard/order-detail-data";
import { format } from "date-fns";

export type FulfilmentStep = {
  id: string;
  title: string;
  detail: string;
  state: "done" | "current" | "todo";
};

export type CustomerTimelineEvent = {
  at: string;
  title: string;
  detail: string;
  state: "done" | "current";
};

export type StaffAuditRecord = {
  at: string;
  action: string;
  tone: "blue" | "green";
  details: string;
  by: string;
};

export type UpdateOrderStatusData = {
  orderId: string;
  paymentLabel: string;
  fulfilmentLabel: string;
  paymentAmount: string;
  customerName: string;
  customerPhone: string;
  productTitle: string;
  productSubtitle: string;
  total: string;
  deliveryPin: string;
  shipmentStatus: string;
  steps: FulfilmentStep[];
  timeline: CustomerTimelineEvent[];
  audit: StaffAuditRecord[];
  defaults: {
    courierName: string;
    trackingNumber: string;
    dispatchDate: string;
    shippingService: string;
    customerNote: string;
  };
};

type OrderDetailExtras = OrderDetail & {
  courierName?: string | null;
  trackingNumber?: string | null;
  dispatchDate?: string | null;
  shippingService?: string | null;
  customerNote?: string | null;
};

function productSummary(order: OrderDetail) {
  const product = order.items[0];
  const weightLabel = product?.weight ?? "";
  const productTitle = product
    ? `${weightLabel ? weightLabel.replace(/\s+/g, "") + " " : ""}${product.nameLines.join(" ")}`
    : "Product";
  const productSubtitle = product?.subtitle || order.items[0]?.sku || "Product";
  return { productTitle, productSubtitle };
}

function fulfilmentSteps(fulfilmentLabel: string): FulfilmentStep[] {
  const order = ["New", "Packing", "Ready to pack", "Ready to ship", "Packed", "Shipped", "Delivered"];
  const idx = Math.max(0, order.indexOf(fulfilmentLabel));
  const titles: Record<string, { title: string; detail: string }> = {
    received: { title: "Order received", detail: "Order placed by customer." },
    payment: { title: "Payment confirmed", detail: "Payment received and verified." },
    packing: { title: "Packing", detail: "Order is being packed and prepared for dispatch." },
    dispatch: { title: "Dispatched", detail: "Order handed over to courier with tracking details." },
    delivered: { title: "Delivered", detail: "Order delivered to the customer." },
  };
  const keys = ["received", "payment", "packing", "dispatch", "delivered"] as const;
  const progressIndex = Math.min(idx + 2, keys.length - 1);
  return keys.map((key, i) => ({
    id: key,
    title: titles[key].title,
    detail: titles[key].detail,
    state: i < progressIndex ? "done" : i === progressIndex ? "current" : "todo",
  }));
}

export function buildUpdateOrderStatusDataFromOrder(order: OrderDetailExtras): UpdateOrderStatusData {
  const { productTitle, productSubtitle } = productSummary(order);
  const extras = order as OrderDetailExtras;

  return {
    orderId: order.id,
    paymentLabel: order.paymentLabel,
    fulfilmentLabel: order.fulfilmentLabel,
    paymentAmount: order.payment.subtotal,
    customerName: order.customer.name,
    customerPhone: order.customer.phone,
    productTitle,
    productSubtitle,
    total: order.payment.totalPaid || order.payment.subtotal,
    deliveryPin: order.pin,
    shipmentStatus: order.fulfilmentLabel,
    steps: fulfilmentSteps(order.fulfilmentLabel),
    timeline: order.history.slice(0, 6).map((event, index) => ({
      at: event.at,
      title: event.title,
      detail: event.detail,
      state: index < order.history.length - 1 ? "done" : "current",
    })),
    audit: order.history
      .filter((_, index) => index % 2 === 0)
      .slice(0, 4)
      .map((event, index) => ({
        at: event.at,
        action: event.title,
        tone: index % 2 === 0 ? ("blue" as const) : ("green" as const),
        details: event.detail,
        by: order.staffNote.by || "Admin",
      })),
    defaults: {
      courierName: extras.courierName ?? "",
      trackingNumber: extras.trackingNumber ?? "",
      dispatchDate: extras.dispatchDate ?? format(new Date(), "d MMM yyyy"),
      shippingService: extras.shippingService ?? "Standard (Insured)",
      customerNote:
        extras.customerNote ??
        "Your order has been dispatched. You can track the delivery using the tracking number above.",
    },
  };
}

export function getUpdateOrderStatusData(orderId: string): UpdateOrderStatusData | null {
  const order = getOrderDetail(orderId);
  if (!order) return null;
  return buildUpdateOrderStatusDataFromOrder(order);
}
