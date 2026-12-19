"use client";

import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  CreditCard,
  IdCard,
  Info,
  Layers,
  ListChecks,
  Lock,
  MapPin,
  Package,
  Printer,
  Shield,
  Truck,
  User,
} from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import type { OrderDetail } from "@/components/dashboard/order-detail-data";
import { OrderDeliveryCard } from "@/components/dashboard/order-delivery-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

function GoldCoinMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 50 50"
      className={cn("h-[50px] w-[50px] shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="order-coin-grad" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#fbe08a" />
          <stop offset="0.6" stopColor="#e0a932" />
          <stop offset="1" stopColor="#b4801c" />
        </radialGradient>
      </defs>
      <circle
        cx="25"
        cy="25"
        r="24"
        fill="url(#order-coin-grad)"
        stroke="#cf9a2c"
        strokeWidth="1.5"
      />
      <circle
        cx="25"
        cy="25"
        r="19"
        fill="none"
        stroke="#fff6cf"
        strokeOpacity="0.6"
        strokeWidth="1"
      />
      <g fill="#fff4c4" fillOpacity="0.85">
        <path d="M25 14c3 3 3 8 0 12-3-4-3-9 0-12z" />
        <path d="M25 27c-1-5-6-8-11-7 1 5 5 8 11 7zM25 27c1-5 6-8 11-7-1 5-5 8-11 7z" />
        <path d="M17 33q8 4 16 0-8 7-16 0z" />
      </g>
    </svg>
  );
}

function SectionTitle({
  icon: Icon,
  children,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  children: ReactNode;
}) {
  return (
    <div className="mb-3.5 flex items-center gap-3">
      <Icon className="h-6 w-6 text-[#127a1f]" strokeWidth={1.7} />
      <h2 className="text-[19px] font-extrabold leading-[1.2] text-[#161b16]">{children}</h2>
    </div>
  );
}

function SoftLabel({
  icon: Icon,
  children,
  action,
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-1.5 flex items-center gap-2.5 rounded-md bg-[#f1f4ee] px-3 py-2.5 text-[14px] font-extrabold text-[#161b16]">
      <Icon className="h-5 w-5 text-[#127a1f]" strokeWidth={1.7} />
      <span>{children}</span>
      {action ? <div className="ml-auto">{action}</div> : null}
    </div>
  );
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Copied to clipboard");
  } catch {
    toast.error("Copy not available");
  }
}

export function OrderDetailPage({
  order,
  onUpdated,
}: {
  order: OrderDetail;
  onUpdated?: (order: OrderDetail) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col px-4 pb-0 pt-4 sm:px-7">
      <p className="mb-5 text-[13px] font-medium text-[#5b645c]">
        <Link href="/orders" className="hover:underline">
          Orders
        </Link>
        <span className="mx-2">/</span>
        {order.id}
      </p>

      <Link
        href="/orders"
        className="mb-3.5 inline-flex items-center gap-2 text-[13.5px] font-bold text-[#127a1f]"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
        Back to orders
      </Link>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[24px] font-extrabold leading-[1.15] tracking-[-0.01em] text-[#161b16] sm:text-[29px]">
              Order {order.id}
            </h1>
            <span className="inline-flex h-[30px] items-center gap-2 rounded-lg bg-[#e8f2e3] px-3.5 text-[13.5px] font-bold text-[#0b5a14] before:h-2 before:w-2 before:rounded-full before:bg-[#127a1f] before:content-['']">
              {order.paymentLabel}
            </span>
            <span className="inline-flex h-[30px] items-center gap-2 rounded-lg border border-[#cfe2c3] bg-[#dcebd2] px-3.5 text-[13.5px] font-bold text-[#0b5a14]">
              <Package className="h-[18px] w-[18px] text-[#127a1f]" strokeWidth={1.7} />
              {order.fulfilmentLabel}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2.5 text-[13.5px] font-medium text-[#2a312a]">
            <CalendarDays className="h-[19px] w-[19px]" strokeWidth={1.7} />
            {order.date}
          </div>
        </div>

        <div className="flex w-full gap-3 sm:w-auto">
          <Button
            type="button"
            variant="outline"
            className="h-[38px] flex-1 rounded-[7px] border-[#e1e6dd] bg-white px-[18px] text-[13.5px] font-bold text-[#161b16] shadow-none hover:bg-[#f1f4ee] sm:flex-none"
            onClick={() => window.print()}
          >
            <Printer className="h-[18px] w-[18px]" strokeWidth={1.7} />
            Print order
          </Button>
          <Button
            type="button"
            asChild
            className="h-[38px] flex-1 rounded-[7px] border-[#127a1f] bg-[#127a1f] px-[18px] text-[13.5px] font-bold text-white shadow-none hover:bg-[#0e6318] sm:flex-none"
          >
            <Link href={`/orders/${order.id}/update-status`}>
              <Package className="h-[18px] w-[18px]" strokeWidth={1.7} />
              Prepare shipment
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-[18px] grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-4">
          <Card className="rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
            <SectionTitle icon={Package}>Items ordered</SectionTitle>
            <div className="overflow-x-auto">
              <Table className="min-w-[600px]">
                <TableHeader>
                  <TableRow className="border-0 hover:bg-transparent">
                    {[
                      "Product",
                      "SKU",
                      "Purity",
                      "Weight",
                      "Qty",
                      "Unit Price (₹)",
                      "Line Total (₹)",
                    ].map((heading) => (
                      <TableHead
                        key={heading}
                        className={cn(
                          "h-[38px] bg-[#f1f4ee] px-2 py-0 text-[11.5px] font-bold text-[#161b16] first:rounded-l-md last:rounded-r-md",
                          (heading === "Qty" ||
                            heading.startsWith("Unit") ||
                            heading.startsWith("Line")) &&
                            "text-right",
                          heading === "Qty" && "text-center",
                        )}
                      >
                        {heading}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item) => (
                    <TableRow key={item.sku} className="border-0 hover:bg-transparent">
                      <TableCell className="px-2 py-4">
                        <div className="flex items-center gap-2.5 text-[12.5px] font-bold leading-[1.35]">
                          <GoldCoinMark />
                          <span>
                            {item.nameLines.map((line) => (
                              <span key={line} className="block">
                                {line}
                              </span>
                            ))}
                            <span className="block font-medium">{item.subtitle}</span>
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-pre-line px-2 py-4 text-[12.5px] font-medium">
                        {item.sku}
                      </TableCell>
                      <TableCell className="whitespace-pre-line px-2 py-4 text-[12.5px] font-medium">
                        {item.purity}
                      </TableCell>
                      <TableCell className="px-2 py-4 text-[12.5px] font-medium">
                        {item.weight}
                      </TableCell>
                      <TableCell className="px-2 py-4 text-center text-[12.5px] font-medium">
                        {item.qty}
                      </TableCell>
                      <TableCell className="px-2 py-4 text-right text-[12.5px] font-medium">
                        {item.unitPrice}
                      </TableCell>
                      <TableCell className="px-2 py-4 text-right text-[13.5px] font-extrabold">
                        {item.lineTotal}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>

          <Card className="rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
            <SectionTitle icon={CreditCard}>Payment summary</SectionTitle>
            <div className="flex items-center justify-between px-1.5 py-2.5 text-[14px] font-medium">
              <span>{order.payment.subtotalLabel}</span>
              <span>{order.payment.subtotal}</span>
            </div>
            <div className="flex items-center justify-between px-1.5 py-2.5 text-[13.5px] font-medium">
              <span className="inline-flex items-center gap-2">
                Packaging
                <Info className="h-[18px] w-[18px] text-[#3b453c]" strokeWidth={1.7} />
              </span>
              <span>{order.payment.packaging}</span>
            </div>
            <div className="flex items-center justify-between px-1.5 py-2.5 text-[13.5px] font-medium">
              <span className="inline-flex items-center gap-2">
                Delivery insurance (covered by Bilva)
                <Info className="h-[18px] w-[18px] text-[#3b453c]" strokeWidth={1.7} />
              </span>
              <span>{order.payment.insurance}</span>
            </div>
            {order.payment.discount ? (
              <div className="flex items-center justify-between px-1.5 py-2.5 text-[13.5px] font-medium">
                <span>Offer {order.payment.coupon || ""}</span>
                <span>−{order.payment.discount}</span>
              </div>
            ) : null}
            <div className="my-1.5 flex items-center justify-between rounded-md bg-[#e8f2e3] px-3.5 py-3 text-[18px] font-extrabold">
              <span>Order total</span>
              <span>{order.payment.totalPaid}</span>
            </div>
            <div className="flex items-center gap-3.5 rounded-lg bg-[#eff5eb] px-3.5 py-3.5">
              <CheckCircle2
                className="h-[30px] w-[30px] shrink-0 text-[#127a1f]"
                strokeWidth={1.7}
              />
              <div>
                <b className="block text-[14.5px] font-bold">{order.payment.statusTitle}</b>
                <span className="text-[12.5px] font-medium text-[#5b645c]">
                  {order.payment.statusDetail}
                </span>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[#e1e6dd] px-1.5 pb-0 pt-3.5 text-[14px] font-medium">
              <span>Transaction reference</span>
              <div className="flex items-center gap-3">
                <span>{order.payment.transactionRef}</span>
                <button
                  type="button"
                  aria-label="Copy transaction reference"
                  className="grid p-0.5 text-[19px] text-[#161b16]"
                  onClick={() => copyText(order.payment.transactionRef)}
                >
                  <Copy className="h-[19px] w-[19px]" strokeWidth={1.7} />
                </button>
              </div>
            </div>
          </Card>
        </div>

        <Card className="rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
          <SectionTitle icon={User}>Customer &amp; delivery</SectionTitle>
          <SoftLabel icon={User}>Customer details</SoftLabel>
          <dl className="grid grid-cols-[96px_1fr] gap-x-1.5 gap-y-1.5 px-3 pb-2.5 pt-1.5 text-[13.5px]">
            <dt className="text-[#3b453c]">Name</dt>
            <dd className="m-0 font-semibold">{order.customer.name}</dd>
            <dt className="text-[#3b453c]">Phone</dt>
            <dd className="m-0 font-semibold">{order.customer.phone}</dd>
            <dt className="text-[#3b453c]">Email</dt>
            <dd className="m-0 font-semibold">{order.customer.email}</dd>
          </dl>

          <SoftLabel
            icon={MapPin}
            action={
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#127a1f]"
                onClick={() => copyText(order.shippingAddress)}
              >
                <ClipboardList className="h-[15px] w-[15px]" strokeWidth={1.7} />
                Copy address
              </button>
            }
          >
            Shipping address
          </SoftLabel>
          <p className="m-0 border-b border-[#e1e6dd] px-3.5 py-2 text-[13.5px] font-medium leading-[1.5]">
            {order.shippingAddressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
          <dl className="mb-3 grid grid-cols-[96px_1fr] gap-x-1.5 gap-y-1.5 border-b border-[#e1e6dd] px-3 pb-2.5 pt-1.5 text-[13.5px]">
            <dt className="text-[#3b453c]">PIN</dt>
            <dd className="m-0 font-semibold">{order.pin}</dd>
          </dl>

          <SoftLabel icon={Truck}>Delivery notes</SoftLabel>
          <p className="mb-1.5 whitespace-pre-line px-3.5 py-2 text-[13.5px] font-medium text-[#2a312a]">
            {order.deliveryNotes}
          </p>
        </Card>
      </div>

      <OrderDeliveryCard order={order} onUpdated={onUpdated ?? (() => undefined)} />

      <Card className="mt-4 rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
        <SectionTitle icon={Shield}>Price and compliance</SectionTitle>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)]">
          <div className="rounded-lg bg-gradient-to-b from-[#f3f7ef] to-[#ecf3e6] px-4 py-3">
            <h3 className="mb-2.5 flex items-center gap-3 text-[14.5px] font-extrabold">
              <Layers className="h-[22px] w-[22px] text-[#127a1f]" strokeWidth={1.7} />
              Metal rate lock (for this order)
            </h3>
            <dl className="grid grid-cols-[120px_1fr] gap-x-1.5 gap-y-1 py-1 pl-0 text-[13.5px] sm:grid-cols-[150px_1fr] sm:pl-[34px]">
              <dt className="text-[#5b645c]">Metal</dt>
              <dd className="m-0 font-semibold">{order.metalLock.metal}</dd>
              <dt className="text-[#5b645c]">Purity</dt>
              <dd className="m-0 font-semibold">{order.metalLock.purity}</dd>
              <dt className="text-[#5b645c]">Rate locked at</dt>
              <dd className="m-0 font-semibold">{order.metalLock.rateLockedAt}</dd>
              <dt className="text-[#5b645c]">Locked on</dt>
              <dd className="m-0 font-semibold">{order.metalLock.lockedOn}</dd>
            </dl>
          </div>
          <i className="hidden bg-[#e1e6dd] xl:block" aria-hidden="true" />
          <div className="rounded-lg bg-gradient-to-b from-[#f3f7ef] to-[#ecf3e6] px-4 py-3">
            <h3 className="mb-2.5 flex items-center gap-3 text-[14.5px] font-extrabold">
              <IdCard className="h-[22px] w-[22px] text-[#127a1f]" strokeWidth={1.7} />
              Identity review
            </h3>
            <div className="mb-3 flex items-center gap-3 rounded-lg bg-[#dfecd6] px-3.5 py-2 text-[14px] font-bold text-[#0b5a14]">
              <CheckCircle2 className="h-5 w-5 text-[#127a1f]" strokeWidth={1.7} />
              {order.kyc.label}
            </div>
            <p className="m-0 text-[13.5px] font-medium leading-[1.55] text-[#2a312a]">
              {order.kyc.detail}
            </p>
          </div>
        </div>
      </Card>

      <Card className="mt-4 rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
        <SectionTitle icon={Clock}>Order history</SectionTitle>
        <ol className="m-0 list-none p-0">
          {order.history.map((event, index) => (
            <li
              key={`${event.title}-${event.at}`}
              className={cn(
                "relative grid grid-cols-[44px_1fr] items-start gap-x-1.5 gap-y-1 pb-[18px] sm:grid-cols-[44px_1fr_auto]",
                index === order.history.length - 1 && "pb-0",
              )}
            >
              {index < order.history.length - 1 ? (
                <span className="absolute bottom-[-4px] left-[15px] top-[30px] w-0.5 bg-[#127a1f]" />
              ) : null}
              <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-[#127a1f] text-white">
                <Check className="h-[17px] w-[17px]" strokeWidth={2.4} />
              </span>
              <div>
                <b className="block text-[15px] font-bold">{event.title}</b>
                <span className="text-[13px] font-medium text-[#5b645c]">{event.detail}</span>
              </div>
              <time className="col-start-2 mr-0 text-[13px] font-medium text-[#161b16] sm:col-start-auto sm:mr-2.5">
                {event.at}
              </time>
            </li>
          ))}
        </ol>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
          <SectionTitle icon={ClipboardList}>Staff notes</SectionTitle>
          <p className="mb-3 rounded-lg bg-[#f1f4ee] px-3.5 py-3 text-[14px] font-medium leading-[1.5]">
            {order.staffNote.body}
          </p>
          <div className="text-[12px] font-medium text-[#5b645c]">
            Added by {order.staffNote.by}
            <span className="mx-2 not-italic">•</span>
            {order.staffNote.at}
          </div>
        </Card>

        <Card className="rounded-[10px] border-[#e1e6dd] p-[18px] shadow-[0_1px_2px_rgba(20,60,20,0.04)]">
          <SectionTitle icon={ListChecks}>Internal actions</SectionTitle>
          {order.internalActions.map((action) => (
            <div key={action} className="flex items-center gap-3 py-2 text-[14.5px] font-medium">
              <span className="grid h-5 w-5 place-items-center rounded bg-[#127a1f] text-white">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
              {action}
            </div>
          ))}
        </Card>
      </div>

      <div className="mt-4 flex items-center gap-4 rounded-lg bg-[#e8f2e3] px-[18px] py-3.5">
        <Lock className="h-[30px] w-[30px] shrink-0 text-[#161b16]" strokeWidth={1.5} />
        <div>
          <b className="block text-[15px] font-bold">Security note</b>
          <span className="text-[13px] font-medium text-[#2a312a]">
            Payment · {order.paymentLabel} ({order.paymentMode || "manual"}). Delivery ·{" "}
            {order.deliveryMode || "manual"}.
          </span>
        </div>
      </div>

      <footer className="mt-5 flex flex-col justify-between gap-3 border-t border-[#e1e6dd] pt-3.5 text-[12.5px] font-medium text-[#2a312a] sm:flex-row sm:items-center">
        <span>
          © 2026 Bilva
          <span className="mx-2">•</span>
          Admin workspace
        </span>
        <span className="flex items-center gap-2">
          <Link href="#" className="font-medium text-inherit">
            Help
          </Link>
          <span>•</span>
          <Link href="/privacy" className="font-medium text-inherit">
            Privacy
          </Link>
          <span>•</span>
          <span>Version 1.0</span>
        </span>
      </footer>
    </div>
  );
}

export default OrderDetailPage;
