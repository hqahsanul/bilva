"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ButtonHTMLAttributes } from "react";
import { format, startOfDay, subDays } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmSelectOrdersDialog } from "@/components/dashboard/confirm-select-orders-dialog";
import { DateRangePicker } from "@/components/dashboard/date-range-picker";
import { OrderStatusPill } from "@/components/dashboard/order-status-pill";
import {
  OrdersMoreFilters,
  type OrdersMoreFiltersValue,
} from "@/components/dashboard/orders-more-filters";
import { ORDER_PROCESS_STEPS, type OrderRow } from "@/components/dashboard/orders-data";
import { bulkReadyToPack, exportOrders, listOrders } from "@/lib/crm-api";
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
import { cn } from "@/lib/utils";

const STAT_ICONS = {
  cart: ShoppingCart,
  alert: TriangleAlert,
  box: Package,
  check: CheckCircle2,
} as const;

type OrderStat = { label: string; value: string; icon: string };

function getLastSevenDaysRange(reference = new Date()): DateRange {
  const to = startOfDay(reference);
  return { from: subDays(to, 7), to };
}

export function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [stats, setStats] = useState<OrderStat[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(getLastSevenDaysRange);
  const [moreFilters, setMoreFilters] = useState<OrdersMoreFiltersValue>({
    categories: [],
    channels: [],
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(handle);
  }, [query]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const result = await listOrders({
        q: debouncedQuery || undefined,
        fulfilment: orderStatus !== "all" ? orderStatus : undefined,
        payment: paymentStatus !== "all" ? paymentStatus : undefined,
        category: moreFilters.categories.join(",") || undefined,
        channel: moreFilters.channels.join(",") || undefined,
        from: dateRange?.from ? format(dateRange.from, "yyyy-MM-dd") : undefined,
        to: dateRange?.to
          ? format(dateRange.to, "yyyy-MM-dd")
          : dateRange?.from
            ? format(dateRange.from, "yyyy-MM-dd")
            : undefined,
        page,
        perPage: pageSize,
      });
      setOrders(result.items);
      setStats(result.stats);
      setTotalOrders(result.total);
      setTotalPages(Math.max(1, result.pages));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, [dateRange, debouncedQuery, moreFilters, orderStatus, page, pageSize, paymentStatus]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const currentPage = Math.min(page, totalPages);
  const pageStart = totalOrders === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = Math.min(currentPage * pageSize, totalOrders);
  const pagedOrders = orders;
  const selectedOrders = orders.filter((order) => selected.includes(order.id));

  const allSelected =
    pagedOrders.length > 0 && pagedOrders.every((order) => selected.includes(order.id));

  function toggleAll(checked: boolean) {
    if (checked) {
      setSelected((current) => {
        const next = new Set(current);
        pagedOrders.forEach((order) => next.add(order.id));
        return Array.from(next);
      });
      return;
    }
    const pageIds = new Set(pagedOrders.map((order) => order.id));
    setSelected((current) => current.filter((id) => !pageIds.has(id)));
  }

  function toggleOne(id: string, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, id] : current.filter((value) => value !== id),
    );
  }

  function resetFilters() {
    setQuery("");
    setOrderStatus("all");
    setPaymentStatus("all");
    setDateRange(getLastSevenDaysRange());
    setMoreFilters({ categories: [], channels: [] });
    setPage(1);
  }

  function changePageSize(size: number) {
    setPageSize(size);
    setPage(1);
  }

  async function handleConfirmReadyToPack(eligibleIds: string[], notifyCustomers: boolean) {
    try {
      await bulkReadyToPack(eligibleIds, notifyCustomers);
      setSelected([]);
      toast.success(
        `${eligibleIds.length} ${eligibleIds.length === 1 ? "order" : "orders"} marked ready to pack${
          notifyCustomers ? " · account updates requested" : ""
        }`,
      );
      await fetchOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk update failed");
    }
  }

  async function handleExportAll() {
    try {
      await exportOrders();
      toast.success("Orders export started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  return (
    <div className="flex min-w-0 flex-col px-3.5 pb-0 pt-4 sm:px-[19px]">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="flex flex-wrap items-center gap-3.5 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] text-[#1b2320] sm:text-[34px]">
            Orders
            {!loading ? (
              <span className="rounded-[5px] bg-[#dff0d4] px-2.5 py-0.5 text-[12px] font-extrabold text-[#0b3d17]">
                LIVE
              </span>
            ) : null}
          </h1>
          <p className="mt-0.5 text-[15px] font-medium text-[#2b332f]">
            Find, review and manage customer orders.
          </p>
        </div>
        <div className="flex flex-wrap gap-3.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleExportAll()}
            className="h-[38px] gap-3 rounded-lg border-[#cfd6d0] bg-white px-5 text-[15px] font-bold text-[#1b2320]"
          >
            <Download className="h-5 w-5" strokeWidth={1.7} />
            Export orders
          </Button>
          <Button
            type="button"
            asChild
            className="h-[38px] gap-3 rounded-lg bg-[#0f5a22] px-5 text-[15px] font-bold text-white shadow-[0_2px_6px_rgba(15,90,34,0.25)] hover:bg-[#0b4a1b]"
          >
            <Link href="/orders/create">
              <Plus className="h-5 w-5" strokeWidth={1.7} />
              Create order
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(stats.length ? stats : [{ label: "Orders", value: "—", icon: "cart" }]).map((stat) => {
          const Icon = STAT_ICONS[stat.icon as keyof typeof STAT_ICONS] ?? ShoppingCart;
          return (
            <Card
              key={stat.label}
              className="flex h-[88px] items-center gap-[18px] rounded-[10px] border-[#e3e7e0] px-5 text-[#0f5a22] shadow-[0_1px_4px_rgba(30,50,30,0.06)]"
            >
              <Icon className="h-[30px] w-[30px] shrink-0" strokeWidth={1.7} />
              <div>
                <small className="block text-[15px] font-semibold text-[#2b332f]">
                  {stat.label}
                </small>
                <b className="mt-0.5 block text-[32px] font-extrabold leading-[1.1] text-[#1b2320]">
                  {stat.value}
                </b>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 flex flex-col gap-3.5 rounded-[10px] border-[#e3e7e0] p-3 shadow-[0_1px_4px_rgba(30,50,30,0.06)] sm:flex-row sm:flex-wrap sm:items-center sm:p-5">
        <div className="flex h-9 min-w-[220px] flex-[1.9] items-center gap-3 rounded-lg border border-[#cfd6d0] bg-[#f4f5f2] px-3.5 text-[#444]">
          <Search className="h-[19px] w-[19px] shrink-0" strokeWidth={1.7} />
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search order number, customer name, phone"
            className="h-auto border-0 bg-transparent p-0 text-[14px] shadow-none placeholder:text-[#444] focus-visible:ring-0"
          />
        </div>

        <Select
          value={orderStatus}
          onValueChange={(value) => {
            setOrderStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-9 w-full rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold shadow-none sm:w-[160px]">
            <SelectValue placeholder="Order status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Order status</SelectItem>
            <SelectItem value="New">New</SelectItem>
            <SelectItem value="Packing">Packing</SelectItem>
            <SelectItem value="Ready to pack">Ready to pack</SelectItem>
            <SelectItem value="Ready to ship">Ready to ship</SelectItem>
            <SelectItem value="Packed">Packed</SelectItem>
            <SelectItem value="Shipped">Shipped</SelectItem>
            <SelectItem value="Delivered">Delivered</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={paymentStatus}
          onValueChange={(value) => {
            setPaymentStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-9 w-full rounded-lg border-[#cfd6d0] bg-white px-3.5 text-[13.5px] font-semibold shadow-none sm:w-[170px]">
            <SelectValue placeholder="Payment status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Payment status</SelectItem>
            <SelectItem value="Paid">Paid</SelectItem>
            <SelectItem value="Pending">Pending</SelectItem>
            <SelectItem value="Failed">Failed</SelectItem>
          </SelectContent>
        </Select>

        <DateRangePicker
          value={dateRange}
          onChange={(range) => {
            setDateRange(range);
            setPage(1);
          }}
          className="w-full sm:w-[220px]"
        />

        <OrdersMoreFilters
          value={moreFilters}
          onChange={(value) => {
            setMoreFilters(value);
            setPage(1);
          }}
          className="w-full sm:w-auto"
        />

        <button
          type="button"
          onClick={resetFilters}
          className="px-1.5 text-[14px] font-bold text-[#0f5a22] underline"
        >
          Reset
        </button>
      </Card>

      {selected.length > 0 ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-3.5 rounded-lg bg-[#e1f2dc] px-4 py-2.5">
          <b className="border-r border-[#9fb59a] pr-3.5 text-[13.5px] font-bold text-[#0d1a12]">
            {selected.length === 1 ? "1 order selected" : `${selected.length} orders selected`}
          </b>
          <Button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="h-[34px] gap-2.5 rounded-md bg-[#0b5a2a] px-4 text-[13px] font-medium text-white hover:bg-[#06441f]"
          >
            <Package className="h-[18px] w-[18px]" strokeWidth={1.6} />
            Mark ready to pack
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void exportOrders(selected).catch(() => toast.error("Export failed"))}
            className="h-[34px] gap-2.5 rounded-md border-[#b9c2bd] bg-[#f1f3f2] px-4 text-[13px] font-medium text-[#0d1a12]"
          >
            <Download className="h-[18px] w-[18px]" strokeWidth={1.6} />
            Export selected
          </Button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="px-1 text-[13.5px] font-medium text-[#0c6b6a] underline"
          >
            Clear selection
          </button>
        </div>
      ) : null}

      <Card className="mt-[14px] overflow-hidden rounded-[10px] border-[#e3e7e0] shadow-[0_1px_4px_rgba(30,50,30,0.06)]">
        <div className="overflow-x-auto">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent">
                <TableHead className="h-16 w-11 bg-[#f2f3f0] px-2.5 py-3">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(value) => toggleAll(value === true)}
                    aria-label="Select all"
                    className="ml-1.5 h-5 w-5 rounded border-2 border-[#555] data-[state=checked]:border-[#0f5a22] data-[state=checked]:bg-[#0f5a22]"
                  />
                </TableHead>
                <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                  Order #
                  <br />
                  Date
                </TableHead>
                <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                  Customer /
                  <br />
                  Phone
                </TableHead>
                <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                  Items
                  <br />
                  <small className="text-[13.5px] font-medium text-[#333]">(Category)</small>
                </TableHead>
                <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                  Total
                  <br />
                  <small className="text-[13.5px] font-medium text-[#333]">(₹)</small>
                </TableHead>
                <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                  Payment
                </TableHead>
                <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                  Fulfilment
                </TableHead>
                <TableHead className="h-16 bg-[#f2f3f0] px-2.5 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && pagedOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-[14px] text-[#46514a]">
                    Loading orders…
                  </TableCell>
                </TableRow>
              ) : null}
              {!loading && pagedOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-[14px] text-[#46514a]">
                    No orders match your filters.
                  </TableCell>
                </TableRow>
              ) : null}
              {pagedOrders.map((order) => (
                <TableRow
                  key={order.id}
                  className={cn(
                    "border-[#eceee9] hover:bg-[#f8faf8]",
                    selected.includes(order.id) && "bg-[#e6f1e0] hover:bg-[#e6f1e0]",
                  )}
                >
                  <TableCell className="h-[70px] px-2.5 py-2.5">
                    <Checkbox
                      checked={selected.includes(order.id)}
                      onCheckedChange={(value) => toggleOne(order.id, value === true)}
                      aria-label={`Select ${order.id}`}
                      className="ml-1.5 h-5 w-5 rounded border-2 border-[#555] data-[state=checked]:border-[#0f5a22] data-[state=checked]:bg-[#0f5a22]"
                    />
                  </TableCell>
                  <TableCell className="h-[70px] px-2.5 py-2.5 text-[14.5px] leading-[1.5]">
                    <b className="block text-[16px] font-bold">{order.id}</b>
                    <span className="font-medium text-[#33403a]">{order.date}</span>
                  </TableCell>
                  <TableCell className="h-[70px] px-2.5 py-2.5 text-[14.5px] leading-[1.5]">
                    <span className="text-[15px] font-semibold">{order.customer}</span>
                    <br />
                    <span className="font-medium text-[#33403a]">{order.phone}</span>
                  </TableCell>
                  <TableCell className="h-[70px] px-2.5 py-2.5 text-[14.5px] leading-[1.5]">
                    <span className="text-[15px] font-semibold">{order.item}</span>
                    <br />
                    <span className="font-semibold text-[#33403a]">{order.category}</span>
                  </TableCell>
                  <TableCell className="h-[70px] px-2.5 py-2.5 text-[17px] font-extrabold">
                    ₹{order.total}
                  </TableCell>
                  <TableCell className="h-[70px] px-2.5 py-2.5">
                    <OrderStatusPill label={order.payment} tone={order.paymentTone} />
                  </TableCell>
                  <TableCell className="h-[70px] px-2.5 py-2.5">
                    <OrderStatusPill label={order.fulfilment} tone={order.fulfilmentTone} />
                  </TableCell>
                  <TableCell className="h-[70px] px-2.5 py-2.5">
                    <Link
                      href={`/orders/${order.id}`}
                      className="inline-flex items-center gap-2.5 text-[15px] font-bold text-[#0f5a22]"
                    >
                      View
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <div className="mt-6 flex flex-col gap-3 text-[15px] font-medium text-[#2b332f] sm:flex-row sm:items-center sm:justify-between">
        <span>
          Showing {pageStart}–{pageEnd} of {totalOrders} orders
          {selected.length > 0 ? ` · ${selected.length} selected` : ""}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={String(pageSize)} onValueChange={(value) => changePageSize(Number(value))}>
            <SelectTrigger className="mr-0 h-[34px] w-[124px] rounded-[7px] border-[#cfd6d0] bg-white px-1.5 text-[14px] font-semibold text-[#1b2320] shadow-none sm:mr-[30px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10 per page</SelectItem>
              <SelectItem value="25">25 per page</SelectItem>
              <SelectItem value="50">50 per page</SelectItem>
            </SelectContent>
          </Select>
          <PaginationButton
            aria-label="Previous page"
            disabled={currentPage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </PaginationButton>
          {Array.from({ length: totalPages }, (_, index) => index + 1)
            .slice(0, 5)
            .map((pageNumber) => (
              <PaginationButton
                key={pageNumber}
                active={pageNumber === currentPage}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </PaginationButton>
            ))}
          {totalPages > 5 ? (
            <>
              <span className="px-1.5">···</span>
              <PaginationButton
                active={currentPage === totalPages}
                onClick={() => setPage(totalPages)}
              >
                {totalPages}
              </PaginationButton>
            </>
          ) : null}
          <PaginationButton
            aria-label="Next page"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </PaginationButton>
        </div>
      </div>

      <Card className="relative mt-[26px] flex h-auto flex-col overflow-hidden rounded-[10px] border-[#d9e8cc] bg-gradient-to-r from-[#eef6e6] via-[#e6f2dc] to-[#dbecce] px-[18px] py-4 shadow-none sm:h-[102px] sm:flex-row sm:items-center sm:py-0">
        <div className="pointer-events-none absolute -bottom-[60px] -right-10 h-[110px] w-[260px] bg-[radial-gradient(ellipse_at_70%_60%,rgba(160,205,130,0.55),transparent_70%)]" />
        <div className="relative z-[1] mb-3 flex h-auto w-full items-center gap-4 border-[#cfdcc4] pr-0 text-[18px] font-extrabold leading-[1.3] text-[#0f5a22] sm:mb-0 sm:h-14 sm:w-[200px] sm:shrink-0 sm:border-r sm:pr-5">
          <BookOpen className="h-8 w-8 shrink-0" strokeWidth={1.7} />
          <span className="text-[#0b3d17]">How to process orders</span>
        </div>
        <div className="relative z-[1] grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-0">
          {ORDER_PROCESS_STEPS.map((step, index) => (
            <div
              key={step.step}
              className={cn(
                "flex items-start gap-3 px-0 sm:h-14 sm:px-[18px]",
                index < ORDER_PROCESS_STEPS.length - 1 && "sm:border-r sm:border-[#cfdcc4]",
              )}
            >
              <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#cfe5bd] text-[14px] font-extrabold text-[#0b3d17]">
                {step.step}
              </span>
              <div>
                <b className="mt-0.5 block text-[15px] font-bold text-[#1b2320]">{step.title}</b>
                <p className="mt-0.5 text-[12.5px] font-medium leading-[1.5] text-[#2b332f]">
                  {step.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="mx-1 mt-[22px] flex items-center gap-2.5 text-[13.5px] font-medium text-[#2b332f]">
        <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.7} />
        Changes are recorded in order history.
      </div>

      <footer className="mt-[34px] flex flex-col gap-2 border-t border-[#e3e7e0] px-1 py-3.5 pb-[18px] text-[13px] text-[#3d4642] sm:flex-row sm:items-center sm:justify-between">
        <div>© 2026 Bilva · Admin workspace</div>
        <div className="flex items-center gap-[18px]">
          <Link href="#" className="font-medium text-inherit">
            Help
          </Link>
          <span>·</span>
          <Link href="/privacy" className="font-medium text-inherit">
            Privacy
          </Link>
          <span>·</span>
          <span>Version 1.0</span>
        </div>
      </footer>

      <ConfirmSelectOrdersDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        selectedOrders={selectedOrders}
        onConfirm={handleConfirmReadyToPack}
      />
    </div>
  );
}

function PaginationButton({
  children,
  active = false,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "grid h-[34px] min-w-[34px] place-items-center rounded-[7px] border border-[#cfd6d0] bg-white px-1.5 text-[14px] font-semibold text-[#1b2320] disabled:cursor-not-allowed disabled:opacity-40",
        active && "border-[#0f5a22] bg-[#0f5a22] font-bold text-white",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export default OrdersPage;
