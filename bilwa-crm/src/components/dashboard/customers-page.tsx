"use client";

import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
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
import { createCustomer, listCustomers, patchCustomer, type CrmCustomer } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

const PER_PAGE_OPTIONS = [10, 25, 50] as const;

export function CustomersPage() {
  const [items, setItems] = useState<CrmCustomer[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [newToday, setNewToday] = useState(0);
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<(typeof PER_PAGE_OPTIONS)[number]>(10);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      try {
        const res = await listCustomers({
          q: q || undefined,
          page,
          perPage,
        });
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
        setNewToday(res.newToday);
        setPages(Math.max(1, res.pages));
      } catch (err) {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Failed to load customers");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [page, perPage, q, reloadToken]);

  function onSearch() {
    const next = qInput.trim();
    setPage(1);
    if (next === q) {
      setReloadToken((n) => n + 1);
    } else {
      setQ(next);
    }
  }

  async function onCreate() {
    if (!name.trim() || !phone.trim()) {
      toast.error("Name and phone are required");
      return;
    }
    try {
      await createCustomer({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        verified: true,
      });
      setName("");
      setPhone("");
      setEmail("");
      toast.success("Customer created");
      setPage(1);
      setReloadToken((n) => n + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    }
  }

  function changePerPage(value: number) {
    setPerPage(value as (typeof PER_PAGE_OPTIONS)[number]);
    setPage(1);
  }

  async function toggleVerified(customer: CrmCustomer) {
    setTogglingId(customer.id);
    try {
      await patchCustomer(customer.id, { verified: !customer.verified });
      toast.success(customer.verified ? "Marked unverified" : "Marked verified");
      setReloadToken((n) => n + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setTogglingId(null);
    }
  }

  const currentPage = Math.min(page, pages);
  const pageStart = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const pageEnd = Math.min(currentPage * perPage, total);
  const pageNumbers = buildPageNumbers(currentPage, pages);

  return (
    <CrmListPage
      title="Customers"
      subtitle={`${total} total · ${newToday} new today`}
      actions={
        <Button
          type="button"
          className="h-10 rounded-[6px] bg-[#0f5a22] px-4 text-[15px] font-bold text-white hover:bg-[#0b4a1b]"
          onClick={() => void onCreate()}
        >
          Add customer
        </Button>
      }
    >
      <div className="mb-5 grid gap-2.5 sm:grid-cols-4">
        <Input
          className="h-10 rounded-[6px] text-[14px] font-semibold"
          placeholder="Search name, phone, email"
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSearch();
          }}
        />
        <Input
          className="h-10 rounded-[6px] text-[14px] font-semibold"
          placeholder="New name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          className="h-10 rounded-[6px] text-[14px] font-semibold"
          placeholder="Phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Input
          className="h-10 rounded-[6px] text-[14px] font-semibold"
          placeholder="Email (optional)"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="py-10 text-center text-[15px] font-semibold text-[#3d4642]">
          Loading customers…
        </p>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-[15px] font-semibold text-[#3d4642]">
          No customers found.
        </p>
      ) : (
        <Table className="text-[15px]">
          <TableHeader>
            <TableRow>
              {["Name", "Phone", "Email", "Verified"].map((h) => (
                <TableHead
                  key={h}
                  className="bg-[#f1f2ef] text-[14px] font-extrabold text-[#1b2320]"
                >
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-semibold text-[#1b2320]">{c.name}</TableCell>
                <TableCell className="font-semibold text-[#2b332f]">{c.phone}</TableCell>
                <TableCell className="font-medium text-[#2b332f]">{c.email || "—"}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!!c.verified}
                      aria-label={`${c.name} verified`}
                      disabled={togglingId === c.id}
                      onClick={() => void toggleVerified(c)}
                      className={cn(
                        "relative h-7 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50",
                        c.verified ? "bg-[#0f5a22]" : "bg-[#b5bdb8]",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform",
                          c.verified ? "left-[20px]" : "left-0.5",
                        )}
                      />
                    </button>
                    <span
                      className={cn(
                        "text-[13px] font-extrabold",
                        c.verified ? "text-[#0b3d17]" : "text-[#6b756f]",
                      )}
                    >
                      {c.verified ? "Yes" : "No"}
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-[#e8ebe5] pt-4 text-[14px] font-semibold text-[#2b332f] sm:flex-row sm:items-center sm:justify-between">
        <span>
          Showing {pageStart}–{pageEnd} of {total} customers
        </span>
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={String(perPage)}
            onValueChange={(value) => changePerPage(Number(value))}
          >
            <SelectTrigger className="h-9 w-[124px] rounded-[6px] border-[#cfd6d0] bg-white text-[14px] font-semibold shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PER_PAGE_OPTIONS.map((n) => (
                <SelectItem key={n} value={String(n)} className="font-semibold">
                  {n} per page
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <PaginationButton
            aria-label="Previous page"
            disabled={currentPage <= 1 || loading}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </PaginationButton>

          {pageNumbers.map((pageNumber, idx) =>
            pageNumber === "…" ? (
              <span key={`ellipsis-${idx}`} className="px-1.5 font-bold text-[#6b756f]">
                ···
              </span>
            ) : (
              <PaginationButton
                key={pageNumber}
                active={pageNumber === currentPage}
                disabled={loading}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </PaginationButton>
            ),
          )}

          <PaginationButton
            aria-label="Next page"
            disabled={currentPage >= pages || loading}
            onClick={() => setPage((value) => Math.min(pages, value + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </PaginationButton>
        </div>
      </div>
    </CrmListPage>
  );
}

function buildPageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const list: (number | "…")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) list.push("…");
  for (let i = start; i <= end; i++) list.push(i);
  if (end < total - 1) list.push("…");
  list.push(total);
  return list;
}

function PaginationButton({
  children,
  active = false,
  disabled = false,
  onClick,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-current={active ? "page" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 min-w-9 items-center justify-center rounded-[6px] border px-2.5 text-[14px] font-bold transition-colors disabled:pointer-events-none disabled:opacity-40",
        active
          ? "border-[#0f5a22] bg-[#0f5a22] text-white"
          : "border-[#cfd6d0] bg-white text-[#1b2320] hover:bg-[#f3f6f1]",
      )}
    >
      {children}
    </button>
  );
}
