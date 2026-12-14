"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Truck } from "lucide-react";
import type { OrderDetail } from "@/components/dashboard/order-detail-data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { changeOrder, refreshOrderDelivery, updateOrderDelivery } from "@/lib/crm-api";

const STATUSES = [
  "New",
  "Packing",
  "Ready to pack",
  "Ready to ship",
  "Packed",
  "Shipped",
  "Delivered",
] as const;

export function OrderDeliveryCard({
  order,
  onUpdated,
}: {
  order: OrderDetail;
  onUpdated: (order: OrderDetail) => void;
}) {
  const delivery = order.delivery;
  const [trackingNumber, setTrackingNumber] = useState(
    delivery?.trackingNumber || order.trackingNumber || "",
  );
  const [status, setStatus] = useState(delivery?.status || order.fulfilmentLabel);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setTrackingNumber(delivery?.trackingNumber || order.trackingNumber || "");
    setStatus(delivery?.status || order.fulfilmentLabel);
  }, [
    order.id,
    order.fulfilmentLabel,
    order.trackingNumber,
    delivery?.trackingNumber,
    delivery?.status,
  ]);

  async function save() {
    setSaving(true);
    try {
      const next = await updateOrderDelivery(order.id, {
        trackingNumber: trackingNumber.trim(),
        fulfilmentStatus: status,
      });
      onUpdated(next);
      toast.success("Delivery details saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save delivery details");
    } finally {
      setSaving(false);
    }
  }

  async function refresh() {
    setRefreshing(true);
    try {
      const next = await refreshOrderDelivery(order.id);
      onUpdated(next);
      setStatus(next.delivery?.status || next.fulfilmentLabel);
      setTrackingNumber(next.delivery?.trackingNumber || next.trackingNumber || "");
      toast.success("Delivery status updated from the partner");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reach the delivery partner");
    } finally {
      setRefreshing(false);
    }
  }

  const paid = order.paymentLabel === "Paid";
  const closed = ["Cancelled", "Returned"].includes(order.fulfilmentLabel);
  const simulated = order.paymentMode === "simulation";
  async function action(kind: string) {
    const needsReference = !simulated && (kind === "confirm" || kind === "refund");
    const reference = needsReference
      ? window
          .prompt(
            kind === "confirm"
              ? "Enter the verified payment reference"
              : "Enter the completed external refund reference",
          )
          ?.trim()
      : undefined;
    if (needsReference && !reference) return;
    if (!needsReference && !window.confirm("Confirm " + kind + " for " + order.id + "?")) return;
    setSaving(true);
    try {
      onUpdated(await changeOrder(order.id, kind, reference));
      toast.success("Order updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Order update failed");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card className="mt-4 rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
      <div className="mb-3 flex items-center gap-2 text-[16px] font-extrabold text-[#161b16]">
        <Truck className="h-5 w-5 text-[#127a1f]" strokeWidth={1.7} />
        Delivery
      </div>
      <p className="mb-3 font-semibold">
        {simulated ? "Simulation · No real funds moved" : "Manual payment"} · {order.paymentLabel}
      </p>
      {!closed && (
        <div className="mb-4 flex flex-wrap gap-3">
          {!paid && (
            <Button
              disabled={saving}
              onClick={() => action(simulated ? "simulate-success" : "confirm")}
            >
              {simulated ? "Simulate payment" : "Confirm receipt"}
            </Button>
          )}
          {!["Shipped", "Delivered"].includes(order.fulfilmentLabel) && (
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => action(paid ? "refund" : "cancel")}
            >
              {paid ? "Refund and cancel" : "Cancel order"}
            </Button>
          )}
          {order.returnRequestedAt && paid && (
            <Button disabled={saving} onClick={() => action("refund")}>
              Confirm return and refund
            </Button>
          )}
        </div>
      )}
      {delivery?.byPartner ? (
        <p className="mb-4 rounded-lg bg-[#e8f2e3] px-3.5 py-3 text-[14px] font-semibold text-[#0b3d17]">
          Orders will be delivered by our delivery partner
          {delivery.partnerName ? ` · ${delivery.partnerName}` : ""}.
        </p>
      ) : (
        <p className="mb-4 text-[13.5px] font-medium text-[#5b645c]">
          Manual delivery · Staff manage tracking and status here.
        </p>
      )}
      <fieldset disabled={!paid || closed}>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">
              Tracking number
            </span>
            <Input
              value={trackingNumber}
              onChange={(event) => setTrackingNumber(event.target.value)}
              placeholder="Partner tracking number"
              className="h-11 rounded-[6px] border-[#d5dbd4] bg-white text-[15px] font-semibold"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-[#3d4642]">Status</span>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-11 rounded-[6px] border-[#d5dbd4] bg-white text-[15px] font-semibold">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
        {delivery?.updatedAt ? (
          <p className="mt-2 text-[12.5px] font-medium text-[#5b645c]">
            Last update {delivery.updatedAt}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-[6px] border-[#cfd6d0] px-4 text-[14px] font-bold"
            disabled={refreshing || !delivery?.statusUrlConfigured}
            onClick={() => void refresh()}
          >
            {refreshing ? "Checking…" : "Check partner status"}
          </Button>
          <Button
            type="button"
            className="h-10 rounded-[6px] bg-[#0f5a22] px-4 text-[14px] font-bold text-white hover:bg-[#0b4a1b]"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? "Saving…" : "Save tracking and status"}
          </Button>
        </div>
      </fieldset>
    </Card>
  );
}
