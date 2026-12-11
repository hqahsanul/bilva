"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type { OrderDetail } from "@/components/dashboard/order-detail-data";
import { UpdateOrderStatusPage } from "@/components/dashboard/update-order-status-page";
import type { UpdateOrderStatusData } from "@/components/dashboard/update-order-status-data";
import { getOrder } from "@/lib/crm-api";

function toUpdateData(order: OrderDetail): UpdateOrderStatusData {
  const fulfilment = order.fulfilmentLabel;
  const steps = [
    {
      id: "received",
      title: "Order received",
      detail: "Order placed by customer.",
      state: "done" as const,
    },
    {
      id: "payment",
      title: "Payment confirmed",
      detail: "Payment received and verified.",
      state: "done" as const,
    },
    {
      id: "packing",
      title: "Packing",
      detail: "Order is being packed and prepared for dispatch.",
      state:
        fulfilment === "Shipped" || fulfilment === "Delivered" || fulfilment === "Packed"
          ? ("done" as const)
          : ("current" as const),
    },
    {
      id: "dispatched",
      title: "Dispatched",
      detail: "Order handed over to courier with tracking details.",
      state:
        fulfilment === "Shipped" || fulfilment === "Delivered"
          ? ("done" as const)
          : fulfilment === "Packed" || fulfilment === "Ready to ship"
            ? ("current" as const)
            : ("todo" as const),
    },
    {
      id: "delivered",
      title: "Delivered",
      detail: "Order delivered to the customer.",
      state: fulfilment === "Delivered" ? ("done" as const) : ("todo" as const),
    },
  ];

  return {
    orderId: order.id,
    paymentLabel: order.paymentLabel,
    fulfilmentLabel: order.fulfilmentLabel,
    paymentAmount: order.payment.totalPaid,
    customerName: order.customer.name,
    customerPhone: order.customer.phone,
    productTitle: order.items[0]?.nameLines?.join(" ") || "Order items",
    productSubtitle: order.items[0]?.subtitle || "",
    total: order.payment.totalPaid,
    deliveryPin: order.pin || "",
    shipmentStatus: order.fulfilmentLabel,
    steps,
    timeline: order.history.map((h, index) => ({
      at: h.at,
      title: h.title,
      detail: h.detail,
      state: index === order.history.length - 1 ? ("current" as const) : ("done" as const),
    })),
    audit: order.history.map((h) => ({
      at: h.at,
      action: h.title,
      tone: "green" as const,
      details: h.detail,
      by: "staff",
    })),
    defaults: {
      courierName: order.courierName || "",
      trackingNumber: order.trackingNumber || "",
      dispatchDate: order.dispatchDate || new Date().toISOString().slice(0, 10),
      shippingService: order.shippingService || "Standard (Insured)",
      customerNote: order.customerNote || "",
    },
  };
}

export default function UpdateOrderStatusRoute() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    getOrder(id)
      .then((data) => {
        if (!cancelled) setOrder(data);
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : "Order not found";
        if (!cancelled) {
          setError(message);
          toast.error(message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const data = useMemo(() => (order ? toUpdateData(order) : null), [order]);

  return (
    <DashboardShell>
      {!data && !error ? (
        <div className="p-8 text-sm text-[#3d4642]">Loading order…</div>
      ) : error ? (
        <div className="p-8 text-sm text-[#d6282b]">{error}</div>
      ) : data ? (
        <UpdateOrderStatusPage data={data} />
      ) : null}
    </DashboardShell>
  );
}
