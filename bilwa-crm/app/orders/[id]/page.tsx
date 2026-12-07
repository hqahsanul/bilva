"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { OrderDetailPage } from "@/components/dashboard/order-detail-page";
import type { OrderDetail } from "@/components/dashboard/order-detail-data";
import { getOrder } from "@/lib/crm-api";

export default function OrderDetailRoute() {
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

  return (
    <DashboardShell>
      {!order && !error ? (
        <div className="p-8 text-sm text-[#3d4642]">Loading order…</div>
      ) : error ? (
        <div className="p-8 text-sm text-[#d6282b]">{error}</div>
      ) : order ? (
        <OrderDetailPage order={order} onUpdated={setOrder} />
      ) : null}
    </DashboardShell>
  );
}
