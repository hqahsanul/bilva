"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Barcode,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Home,
  Info,
  Layers,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  Tag,
  Truck,
  User,
} from "lucide-react";
import type { UpdateOrderStatusData } from "@/components/dashboard/update-order-status-data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { dispatchOrder, updateFulfilment } from "@/lib/crm-api";

const SHIPPING_SERVICES = [
  "Standard (Insured)",
  "Express (Insured)",
  "Same-day (Insured)",
] as const;

export function UpdateOrderStatusPage({ data }: { data: UpdateOrderStatusData }) {
  const router = useRouter();
  const [courierName, setCourierName] = useState(data.defaults.courierName);
  const [trackingNumber, setTrackingNumber] = useState(data.defaults.trackingNumber);
  const [dispatchDate, setDispatchDate] = useState(data.defaults.dispatchDate);
  const [shippingService, setShippingService] = useState(data.defaults.shippingService);
  const [customerNote, setCustomerNote] = useState(data.defaults.customerNote);
  const [sendUpdate, setSendUpdate] = useState(true);
  const [saving, setSaving] = useState(false);

  async function handleConfirm() {
    if (data.paymentLabel !== "Paid") {
      toast.error("Confirm payment first");
      return;
    }
    if (!courierName.trim() || !trackingNumber.trim() || !dispatchDate.trim()) {
      toast.error("Please fill all required dispatch fields");
      return;
    }
    setSaving(true);
    try {
      if (
        data.fulfilmentLabel === "New" ||
        data.fulfilmentLabel === "Packing" ||
        data.fulfilmentLabel === "Ready to pack"
      ) {
        await updateFulfilment(data.orderId, { fulfilmentStatus: "Packed" });
      }
      await dispatchOrder(data.orderId, {
        courierName: courierName.trim(),
        trackingNumber: trackingNumber.trim(),
        dispatchDate: dispatchDate.trim(),
        shippingService,
        customerNote: customerNote.trim() || undefined,
        sendUpdate,
      });
      toast.success(sendUpdate ? "Dispatch confirmed · tracking saved" : "Dispatch confirmed");
      router.push(`/orders/${data.orderId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Dispatch failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col px-3.5 pb-0 pt-4 sm:px-5">
      <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#5b6660]">
        <Home className="h-3.5 w-3.5" strokeWidth={1.7} />
        <span>/</span>
        <Link href="/orders" className="hover:underline">
          Orders
        </Link>
        <span>/</span>
        <Link href={`/orders/${data.orderId}`} className="hover:underline">
          Order {data.orderId}
        </Link>
        <span>/</span>
        <span className="font-semibold text-[#0f7a36]">Update status</span>
      </div>

      <h1 className="text-[26px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#0d1a12] sm:text-[31px]">
        Update order status
      </h1>
      <div className="mt-2 inline-flex w-fit items-center gap-2 rounded-full bg-[#e1f2dc] px-3 py-1.5 text-[13px] font-semibold text-[#0b5a2a]">
        <span className="h-2 w-2 rounded-full bg-[#0f7a36]" />
        Currently: {data.paymentLabel} · {data.fulfilmentLabel}
      </div>

      <div className="mt-3 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_306px]">
        <div className="min-w-0 space-y-1.5">
          <div className="flex gap-3.5 rounded-lg bg-[#e1f2dc] px-4 py-3">
            <CheckCircle2
              className="mt-0.5 h-[26px] w-[26px] shrink-0 text-[#0b5a2a]"
              strokeWidth={1.7}
            />
            <div>
              <h3 className="text-[15.5px] font-bold text-[#0d1a12]">
                Payment · {data.paymentLabel}
              </h3>
              <p className="mt-0.5 text-[12px] font-medium text-[#2c3a31]">
                The customer&apos;s payment of {data.paymentAmount} has been received and verified.
              </p>
            </div>
          </div>

          <div className="flex gap-3.5 rounded-lg bg-[#e1f2dc] px-4 py-3">
            <ShieldCheck
              className="mt-0.5 h-[26px] w-[26px] shrink-0 text-[#0b5a2a]"
              strokeWidth={1.7}
            />
            <div>
              <h3 className="text-[15.5px] font-bold text-[#0d1a12]">
                Insured shipping covered by Bilva
              </h3>
              <p className="mt-0.5 text-[12px] font-medium text-[#2c3a31]">
                This order will be shipped with transit insurance at no extra cost.
              </p>
            </div>
          </div>

          <Card className="mt-2.5 rounded-[10px] border-[#e4e8e5] p-3.5 shadow-none sm:p-3.5">
            <h2 className="text-[18px] font-bold tracking-[-0.01em] text-[#0d1a12]">
              Fulfillment progress
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-[#5b6660]">
              Move the order forward in the delivery process.
            </p>

            <ol className="mt-2.5 list-none space-y-0 p-0">
              {data.steps.map((step, index) => {
                const isLast = index === data.steps.length - 1;
                return (
                  <li
                    key={step.id}
                    className={cn(
                      "relative flex items-start gap-4 py-1.5 pl-3",
                      step.state === "current" &&
                        "my-1 -mx-1.5 rounded-md bg-[#e1f2dc] px-2.5 py-2 pl-[18px]",
                    )}
                  >
                    {!isLast ? (
                      <span
                        className={cn(
                          "absolute left-[25px] top-[30px] bottom-[-10px] w-0.5",
                          step.state === "current" && "left-[31px] top-[34px]",
                          step.state === "todo" ? "bg-[#c9d0cc]" : "bg-[#0b5a2a]",
                        )}
                      />
                    ) : null}
                    <span
                      className={cn(
                        "relative z-[1] mt-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full",
                        step.state === "done" && "bg-[#0b5a2a] text-white",
                        step.state === "current" && "border-[7px] border-[#0b5a2a] bg-white",
                        step.state === "todo" && "border-2 border-[#b9c2bd] bg-white",
                      )}
                    >
                      {step.state === "done" ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                      ) : null}
                    </span>
                    <div>
                      <b className="block text-[14px] font-bold text-[#0d1a12]">{step.title}</b>
                      <span className="mt-0.5 block text-[11.5px] font-medium text-[#4a564f]">
                        {step.detail}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>

            <hr className="my-3 border-0 border-t border-[#e4e8e5]" />

            <h2 className="text-[18px] font-bold tracking-[-0.01em] text-[#0d1a12]">
              Dispatch details
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-[#5b6660]">
              Confirm the dispatch details to move this order to{" "}
              <span className="text-[#0d1a12]">Dispatched</span>.
            </p>

            <div className="mt-2.5 mb-3 flex gap-3 rounded-md bg-[#e1f2dc] px-3 py-2.5">
              <Truck className="h-[26px] w-[26px] shrink-0 text-[#0b5a2a]" strokeWidth={1.7} />
              <div>
                <b className="block text-[15px] font-bold text-[#0d1a12]">Move to: Dispatched</b>
                <span className="text-[11.5px] font-medium text-[#0d1a12]">
                  The order will be marked as Dispatched and tracking will be shared with the
                  customer.
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 px-0.5 sm:grid-cols-2 sm:gap-x-3.5">
              <Field
                label="Courier name"
                required
                icon={<Truck className="h-4 w-4 text-[#0d1a12]" strokeWidth={1.7} />}
              >
                <Input
                  value={courierName}
                  onChange={(event) => setCourierName(event.target.value)}
                  className="h-auto flex-1 border-0 bg-transparent p-0 text-[12px] shadow-none focus-visible:ring-0"
                />
              </Field>

              <Field
                label="Tracking number"
                required
                icon={<Barcode className="h-4 w-4 text-[#0d1a12]" strokeWidth={1.7} />}
              >
                <Input
                  value={trackingNumber}
                  onChange={(event) => setTrackingNumber(event.target.value)}
                  className="h-auto flex-1 border-0 bg-transparent p-0 text-[12px] shadow-none focus-visible:ring-0"
                />
              </Field>

              <Field
                label="Dispatch date"
                required
                icon={<CalendarDays className="h-4 w-4 text-[#0d1a12]" strokeWidth={1.7} />}
              >
                <Input
                  value={dispatchDate}
                  onChange={(event) => setDispatchDate(event.target.value)}
                  className="h-auto flex-1 border-0 bg-transparent p-0 text-[12px] shadow-none focus-visible:ring-0"
                />
              </Field>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#0d1a12]">
                  Shipping service <span className="text-[#e5322d]">*</span>
                </label>
                <Select value={shippingService} onValueChange={setShippingService}>
                  <SelectTrigger className="h-[38px] gap-2.5 rounded-md border-[#cfd6d2] px-2.5 text-[12px] shadow-none focus:ring-0">
                    <Layers className="h-4 w-4 shrink-0 text-[#0d1a12]" strokeWidth={1.7} />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SHIPPING_SERVICES.map((service) => (
                      <SelectItem key={service} value={service}>
                        {service}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-[#0d1a12]">
                  Note to customer (optional)
                </label>
                <div className="flex items-start gap-2.5 rounded-md border border-[#cfd6d2] bg-white px-2.5 py-2">
                  <MessageSquare
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0d1a12]"
                    strokeWidth={1.7}
                  />
                  <Textarea
                    value={customerNote}
                    onChange={(event) => setCustomerNote(event.target.value)}
                    rows={2}
                    className="min-h-[48px] flex-1 resize-none border-0 bg-transparent p-0 text-[12px] leading-[1.35] shadow-none focus-visible:ring-0"
                  />
                </div>
              </div>

              <label className="mt-0.5 flex cursor-pointer items-start gap-2.5 sm:col-span-2">
                <Checkbox
                  checked={sendUpdate}
                  onCheckedChange={(value) => setSendUpdate(value === true)}
                  className="mt-0.5 h-4 w-4 rounded-[3px] border-[#0b5a2a] data-[state=checked]:bg-[#0b5a2a] data-[state=checked]:text-white"
                />
                <span>
                  <b className="block text-[12px] font-medium text-[#0d1a12]">
                    Notify in customer account
                  </b>
                  <span className="text-[10.5px] font-medium text-[#4a564f]">
                    Add an in-app notification for linked customers who opted in.
                  </span>
                </span>
              </label>
            </div>

            <hr className="my-3 border-0 border-t border-[#e4e8e5]" />

            <div className="mb-2.5 flex gap-3 rounded-md border border-[#f3dfb4] bg-[#fdf0d6] px-3 py-2.5">
              <Info className="mt-0.5 h-6 w-6 shrink-0 text-[#b9770e]" strokeWidth={1.7} />
              <div>
                <b className="block text-[14px] font-bold text-[#0d1a12]">
                  This action will update the customer tracking page
                </b>
                <span className="text-[11.5px] font-medium text-[#3c3a33]">
                  The order status will change to Dispatched, and the tracking details will be
                  visible to the customer immediately.
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(`/orders/${data.orderId}`)}
                className="h-[42px] rounded-md border-[1.5px] border-[#a9b2ad] bg-white text-[15px] font-bold text-[#0d1a12] shadow-none hover:bg-[#f3f5f4]"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirm()}
                className="h-[42px] gap-2.5 rounded-md border-0 bg-[#0b5a2a] text-[15px] font-bold text-white shadow-none hover:bg-[#06441f]"
              >
                <Truck className="h-[22px] w-[22px]" strokeWidth={1.7} />
                Confirm dispatch
              </Button>
            </div>
          </Card>
        </div>

        <Card className="order-first rounded-[10px] border-[#e4e8e5] px-3.5 pb-1.5 pt-3.5 shadow-none xl:order-none">
          <h2 className="mb-1.5 text-[18px] font-bold tracking-[-0.01em] text-[#0d1a12]">
            Order summary
          </h2>
          <SummaryRow icon={Tag} label="Order ID" value={data.orderId} />
          <SummaryRow
            icon={User}
            label="Customer"
            value={data.customerName}
            sub={data.customerPhone}
            subInk
          />
          <SummaryRow
            icon={Package}
            label="Product"
            value={data.productTitle}
            sub={data.productSubtitle}
          />
          <SummaryRow icon={Coins} label="Total" value={data.total} big />
          <SummaryRow icon={MapPin} label="Delivery PIN" value={data.deliveryPin} big />
          <div className="flex items-center gap-3 border-b-0 py-2.5">
            <Truck className="h-[19px] w-[19px] shrink-0 text-[#0d1a12]" strokeWidth={1.7} />
            <span className="w-[90px] shrink-0 text-[12.5px] font-medium text-[#0d1a12]">
              Shipment status
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#e1f2dc] px-3 py-1.5 text-[12.5px] font-semibold text-[#0b5a2a]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0f7a36]" />
              {data.shipmentStatus}
            </span>
          </div>
        </Card>
      </div>

      <Card className="mt-4 rounded-[10px] border-[#e4e8e5] p-3.5 shadow-none">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-[26px] w-[26px] shrink-0 text-[#0d1a12]" strokeWidth={1.7} />
          <div>
            <h2 className="text-[16.5px] font-bold tracking-[-0.01em] text-[#0d1a12]">
              Order timeline (customer events)
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-[#5b6660]">
              Key order events that are also shown to the customer on the tracking page.
            </p>
          </div>
        </div>

        <ol className="mt-2 list-none p-0">
          {data.timeline.map((event, index) => {
            const isLast = index === data.timeline.length - 1;
            return (
              <li
                key={`${event.title}-${event.at}`}
                className="relative grid grid-cols-[24px_1fr] items-start gap-x-3 gap-y-0.5 py-1.5 sm:grid-cols-[24px_140px_1fr]"
              >
                {!isLast ? (
                  <span className="absolute bottom-[-8px] left-[11px] top-[26px] w-0.5 bg-[#0b5a2a]" />
                ) : null}
                <span
                  className={cn(
                    "relative z-[1] ml-0.5 mt-0.5 grid h-5 w-5 place-items-center rounded-full",
                    event.state === "current"
                      ? "border-4 border-[#0b5a2a] bg-white"
                      : "bg-[#0b5a2a] text-white",
                  )}
                >
                  {event.state === "done" ? (
                    <Check className="h-[11px] w-[11px]" strokeWidth={3.2} />
                  ) : null}
                </span>
                <time className="col-start-2 pt-1 text-[12.5px] font-medium text-[#0d1a12] sm:col-start-auto">
                  {event.at}
                </time>
                <div className="col-start-2 sm:col-start-auto">
                  {event.state === "current" ? (
                    <span className="-ml-1.5 inline-block rounded bg-[#e1f2dc] px-1.5 py-px text-[12.5px] font-bold text-[#0d1a12]">
                      {event.title}
                    </span>
                  ) : (
                    <b className="block text-[12.5px] font-bold text-[#0d1a12]">{event.title}</b>
                  )}
                  <span className="block text-[11.5px] font-medium text-[#3c4640]">
                    {event.detail}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      <Card className="mt-4 rounded-[10px] border-[#e4e8e5] p-3.5 shadow-none">
        <div className="flex items-start gap-3">
          <User className="mt-0.5 h-[26px] w-[26px] shrink-0 text-[#0d1a12]" strokeWidth={1.7} />
          <div>
            <h2 className="text-[16.5px] font-bold tracking-[-0.01em] text-[#0d1a12]">
              Staff audit records (admin actions)
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-[#5b6660]">
              A record of actions taken by the Bilva team for this order.
            </p>
          </div>
        </div>

        <div className="mt-2 overflow-x-auto">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent">
                {[
                  { label: "Date & time", width: "w-[24%]" },
                  { label: "Action", width: "w-[16%]" },
                  { label: "Details", width: "" },
                  { label: "By", width: "w-[15%]" },
                ].map((heading) => (
                  <TableHead
                    key={heading.label}
                    className={cn(
                      "h-auto bg-[#f3f5f4] px-2 py-1.5 text-[11.5px] font-bold text-[#0d1a12]",
                      heading.width,
                    )}
                  >
                    {heading.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.audit.map((row) => (
                <TableRow
                  key={`${row.at}-${row.action}`}
                  className="border-b border-[#e4e8e5] last:border-0 hover:bg-transparent"
                >
                  <TableCell className="px-2 py-1.5 text-[11.5px] font-medium text-[#0d1a12]">
                    {row.at}
                  </TableCell>
                  <TableCell className="px-2 py-1.5">
                    <span
                      className={cn(
                        "inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-medium",
                        row.tone === "green"
                          ? "bg-[#e1f2dc] text-[#0d1a12]"
                          : "bg-[#e8eef2] text-[#0d1a12]",
                      )}
                    >
                      {row.action}
                    </span>
                  </TableCell>
                  <TableCell className="px-2 py-1.5 text-[11.5px] font-medium text-[#0d1a12]">
                    {row.details}
                  </TableCell>
                  <TableCell className="px-2 py-1.5 text-[11.5px] font-medium text-[#0d1a12]">
                    {row.by}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <footer className="mt-[22px] flex flex-col justify-between gap-3 border-t border-[#e4e8e5] pt-3 text-[11px] font-medium text-[#3c4640] sm:flex-row sm:items-center">
        <span>© 2026 Bilva · Admin workspace</span>
        <span className="flex items-center gap-3.5">
          <Link href="#" className="text-inherit">
            Help
          </Link>
          <span>·</span>
          <Link href="/privacy" className="text-inherit">
            Privacy
          </Link>
          <span>Version 1.0</span>
        </span>
      </footer>
    </div>
  );
}

function Field({
  label,
  required,
  icon,
  children,
}: {
  label: string;
  required?: boolean;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-bold text-[#0d1a12]">
        {label}
        {required ? <span className="text-[#e5322d]"> *</span> : null}
      </label>
      <div className="flex h-[38px] items-center gap-2.5 rounded-md border border-[#cfd6d2] bg-white px-2.5">
        {icon}
        {children}
      </div>
    </div>
  );
}

function SummaryRow({
  icon: Icon,
  label,
  value,
  sub,
  subInk,
  big,
}: {
  icon: typeof Tag;
  label: string;
  value: string;
  sub?: string;
  subInk?: boolean;
  big?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-[#e4e8e5] py-2.5">
      <Icon className="h-[19px] w-[19px] shrink-0 text-[#0d1a12]" strokeWidth={1.7} />
      <span className="w-[90px] shrink-0 text-[12.5px] font-medium text-[#0d1a12]">{label}</span>
      <div
        className={cn(
          "ml-auto text-right font-bold text-[#0d1a12]",
          big ? "text-[16px]" : "text-[14px]",
        )}
      >
        {value}
        {sub ? (
          <small
            className={cn(
              "mt-0.5 block text-[11.5px] font-normal",
              subInk ? "text-[#0d1a12]" : "text-[#5b6660]",
            )}
          >
            {sub}
          </small>
        ) : null}
      </div>
    </div>
  );
}

export default UpdateOrderStatusPage;
