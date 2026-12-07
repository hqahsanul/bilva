"use client";

import { useState } from "react";
import { Ban, CheckCircle2, Info, Package, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type ConfirmSelectOrder = {
  id: string;
  payment: string;
  fulfilment: string;
};

type ConfirmSelectOrdersDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedOrders: ConfirmSelectOrder[];
  onConfirm: (eligibleIds: string[], notifyCustomers: boolean) => void;
};

export function isOrderEligibleForReadyToPack(order: ConfirmSelectOrder) {
  return order.payment === "Paid" && order.fulfilment === "Packing";
}

export function ConfirmSelectOrdersDialog({
  open,
  onOpenChange,
  selectedOrders,
  onConfirm,
}: ConfirmSelectOrdersDialogProps) {
  const [notifyCustomers, setNotifyCustomers] = useState(false);

  const eligibleOrders = selectedOrders.filter(isOrderEligibleForReadyToPack);
  const eligibleCount = eligibleOrders.length;
  const blockedCount = selectedOrders.length - eligibleCount;
  const eligibleIds = eligibleOrders.map((order) => order.id);

  const title =
    eligibleCount === 1
      ? "Mark 1 order ready to pack?"
      : `Mark ${eligibleCount} orders ready to pack?`;

  const ordersLabel =
    eligibleCount === 0
      ? "None of the selected orders can be updated."
      : eligibleIds.length > 6
        ? `${eligibleIds.slice(0, 6).join(", ")} +${eligibleIds.length - 6} more`
        : eligibleIds.join(", ");

  const notifyCopy =
    eligibleCount === 1
      ? "Send an update to this customer about their order status."
      : `Send an update to these ${eligibleCount} customers about their order status.`;

  const confirmLabel =
    eligibleCount === 1 ? "Confirm 1 order" : `Confirm ${eligibleCount} orders`;

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setNotifyCustomers(false);
    onOpenChange(nextOpen);
  }

  function handleConfirm() {
    if (eligibleCount === 0) return;
    onConfirm(eligibleIds, notifyCustomers);
    setNotifyCustomers(false);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="w-[455px] max-w-[calc(100vw-32px)] gap-0 rounded-[14px] border-0 bg-white p-6 pb-[22px] shadow-[0_20px_60px_rgba(0,0,0,0.3)] sm:rounded-[14px]"
      >
        <DialogClose asChild>
          <button
            type="button"
            aria-label="Close"
            className="absolute right-3.5 top-3.5 text-[#0d1a12] transition-opacity hover:opacity-70"
          >
            <X className="h-5 w-5" strokeWidth={1.8} />
          </button>
        </DialogClose>

        <div className="mx-auto mb-2.5 grid h-[62px] w-[62px] place-items-center rounded-full bg-[#e1f2dc] text-[#0b5a2a]">
          <Package className="h-8 w-8" strokeWidth={1.5} />
        </div>

        <DialogTitle className="text-center text-[24px] font-extrabold tracking-[-0.01em] text-[#0d1a12]">
          {title}
        </DialogTitle>
        <DialogDescription className="mt-1.5 text-center text-[13.5px] text-[#2c3a31]">
          This updates fulfilment status for the selected paid orders.
        </DialogDescription>

        <div className="mt-4 overflow-hidden rounded-lg border border-[#e4e8e5] bg-[#f3f5f4]">
          <div className="px-4 py-2.5 text-[13px] text-[#0d1a12]">
            <b className="mb-0.5 block text-[13.5px] font-bold">
              Orders to update ({eligibleCount})
            </b>
            <span className="text-[#2c3a31]">{ordersLabel}</span>
          </div>
          <div className="grid grid-cols-2 border-t border-[#e4e8e5] bg-[#f8f9f8]">
            <div className="flex items-center gap-2.5 px-6 py-2.5 text-[14px] font-bold text-[#0f7a36]">
              <CheckCircle2 className="h-6 w-6 shrink-0" strokeWidth={1.6} />
              <span className="text-[#0d1a12]">{eligibleCount} eligible</span>
            </div>
            <div className="flex items-center gap-2.5 border-l border-[#e4e8e5] px-6 py-2.5 text-[14px] font-bold text-[#e5322d]">
              <Ban className="h-6 w-6 shrink-0" strokeWidth={1.6} />
              <span className="text-[#0d1a12]">{blockedCount} blocked</span>
            </div>
          </div>
        </div>

        {blockedCount > 0 ? (
          <p className="mt-2.5 text-[11.5px] text-[#7a4a05]">
            Only paid orders that are in Packing can be marked ready to pack. Others will be left
            unchanged.
          </p>
        ) : null}

        <div className="mt-4 flex items-center gap-2.5 rounded-md bg-[#dcecf6] px-3 py-2.5 text-[13px] text-[#0d1a12]">
          <Info className="h-[19px] w-[19px] shrink-0 text-[#1d6fb8]" strokeWidth={1.6} />
          Payment status will not change. Customers may be notified.
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <Checkbox
            checked={notifyCustomers}
            onCheckedChange={(value) => setNotifyCustomers(value === true)}
            className="mt-0.5 h-[18px] w-[18px] rounded border-[#6b7770] data-[state=checked]:border-[#0b5a2a] data-[state=checked]:bg-[#0b5a2a]"
          />
          <span>
            <b className="block text-[13.5px] font-bold text-[#0d1a12]">Notify customers</b>
            <span className="text-[11.5px] text-[#3c4640]">{notifyCopy}</span>
          </span>
        </label>

        <div className="mt-5 grid grid-cols-1 gap-4 px-1.5 sm:grid-cols-[1fr_1.3fr]">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-md border-[#cfd6d2] bg-white text-[14px] font-semibold text-[#0d1a12] shadow-[0_1px_2px_rgba(0,0,0,0.1)]"
            >
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            disabled={eligibleCount === 0}
            onClick={handleConfirm}
            className={cn(
              "h-10 rounded-md bg-[#0b5a2a] text-[14px] font-semibold text-white hover:bg-[#06441f]",
              eligibleCount === 0 && "opacity-50",
            )}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
