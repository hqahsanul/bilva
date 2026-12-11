"use client";

import { useCallback, useEffect, useMemo, useState, type ButtonHTMLAttributes } from "react";
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { listInventory, updateInventoryStock, type CrmInventoryItem } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

const MAX_STOCK = 1_000_000;

type StockMode = "set" | "add" | "remove";

const STOCK_MODES: { id: StockMode; label: string; hint: string }[] = [
  { id: "set", label: "Set quantity", hint: "Enter the exact number of units on hand." },
  { id: "add", label: "Add stock", hint: "Units received, to add to the current stock." },
  { id: "remove", label: "Remove stock", hint: "Units to take out (damage, correction, etc.)." },
];

const primaryBtn =
  "h-[38px] gap-3 rounded-lg bg-[#0f5a22] px-5 text-[15px] font-bold text-white shadow-[0_2px_6px_rgba(15,90,34,0.25)] hover:bg-[#0b4a1b]";

export function InventoryPage() {
  const [items, setItems] = useState<CrmInventoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<CrmInventoryItem | null>(null);
  const [mode, setMode] = useState<StockMode>("set");
  const [quantity, setQuantity] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listInventory({
        lowStockOnly: lowOnly || undefined,
        page,
        perPage: pageSize,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(Math.max(1, res.pages));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, [lowOnly, page, pageSize]);

  useEffect(() => {
    void fetchInventory();
  }, [fetchInventory]);

  const currentPage = Math.min(page, totalPages);
  const pageStart = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const pageEnd = Math.min(total, currentPage * pageSize);

  const pageNumbers = useMemo(() => {
    const all = Array.from({ length: totalPages }, (_, i) => i + 1);
    if (totalPages <= 5) return all;
    return all.slice(0, 5);
  }, [totalPages]);

  const parsedQty = quantity === "" ? null : Number(quantity);
  const newStock =
    editing && parsedQty != null
      ? mode === "set"
        ? parsedQty
        : mode === "add"
          ? editing.stock + parsedQty
          : editing.stock - parsedQty
      : null;

  let quantityError = "";
  if (editing && parsedQty != null && newStock != null) {
    if (newStock < 0) quantityError = `Only ${editing.stock} in stock, so you can't remove ${parsedQty}.`;
    else if (newStock > MAX_STOCK) quantityError = `Stock can't exceed ${MAX_STOCK.toLocaleString("en-IN")} units.`;
  }

  const canSave =
    editing != null &&
    parsedQty != null &&
    !quantityError &&
    (mode === "set" ? parsedQty !== editing.stock : parsedQty > 0);

  function openEdit(row: CrmInventoryItem) {
    setEditing(row);
    setMode("set");
    setQuantity(String(row.stock));
  }

  function closeEdit() {
    if (saving) return;
    setEditing(null);
    setQuantity("");
  }

  function changeMode(next: StockMode) {
    if (!editing) return;
    setMode(next);
    setQuantity(next === "set" ? String(editing.stock) : "");
  }

  async function onSaveStock() {
    if (!editing || !canSave || parsedQty == null) return;
    setSaving(true);
    try {
      const updated = await updateInventoryStock(
        editing.sku,
        mode === "set" ? { stock: parsedQty } : { adjustBy: mode === "add" ? parsedQty : -parsedQty },
      );
      toast.success(`${updated.sku} stock updated to ${updated.stock}`);
      setEditing(null);
      setQuantity("");
      await fetchInventory();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update stock");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CrmListPage
      title="Inventory"
      subtitle="Stock levels across published products · paginated"
      actions={
        <Button
          type="button"
          variant="outline"
          className="h-9 border-[#cfd6d0]"
          onClick={() => {
            setLowOnly((value) => !value);
            setPage(1);
          }}
        >
          {lowOnly ? "Show all" : "Low stock only"}
        </Button>
      }
    >
      {loading ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">Loading inventory…</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">No inventory rows.</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                {["SKU", "Name", "Category", "Stock", "Status", "Action"].map((h) => (
                  <TableHead key={h} className="bg-[#f1f2ef] font-extrabold text-[#1b2320]">
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.sku}>
                  <TableCell className="font-semibold">{row.sku}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{row.category}</TableCell>
                  <TableCell>{row.stock}</TableCell>
                  <TableCell>{row.status}</TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      aria-label={`Edit stock for ${row.sku}`}
                      className="inline-flex items-center gap-2 text-[14px] font-bold text-[#0f5a22] hover:underline"
                    >
                      Edit
                      <Pencil className="h-4 w-4" strokeWidth={1.8} />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="mt-6 flex flex-col gap-3 text-[15px] font-medium text-[#2b332f] sm:flex-row sm:items-center sm:justify-between">
            <span>
              Showing {pageStart}–{pageEnd} of {total} items
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={String(pageSize)}
                onValueChange={(value) => {
                  setPageSize(Number(value));
                  setPage(1);
                }}
              >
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
              {pageNumbers.map((pageNumber) => (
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
        </>
      )}

      <Dialog
        open={editing != null}
        onOpenChange={(open) => {
          if (!open) closeEdit();
        }}
      >
        <DialogContent className="max-w-md rounded-[12px] border-[#e3e7e0] bg-[#fafbf8] p-6 shadow-[0_8px_30px_rgba(30,50,30,0.12)]">
          <DialogHeader>
            <DialogTitle className="text-[22px] font-extrabold tracking-[-0.02em] text-[#1b2320]">
              Update stock
            </DialogTitle>
            <DialogDescription className="text-[14px] text-[#46514a]">
              {editing ? `${editing.name} · ${editing.sku}` : ""}
            </DialogDescription>
          </DialogHeader>

          {editing ? (
            <div className="mt-2 space-y-4">
              <div className="grid grid-cols-3 gap-3 rounded-lg border border-[#e3e7e0] bg-white p-3 text-[13px]">
                <div>
                  <p className="text-[#46514a]">Category</p>
                  <p className="font-semibold text-[#1b2320]">{editing.category}</p>
                </div>
                <div>
                  <p className="text-[#46514a]">Current stock</p>
                  <p className="text-[18px] font-extrabold leading-tight text-[#1b2320]">{editing.stock}</p>
                </div>
                <div>
                  <p className="text-[#46514a]">Status</p>
                  <p className="font-semibold text-[#1b2320]">{editing.status}</p>
                </div>
              </div>

              <div
                role="radiogroup"
                aria-label="Stock update type"
                className="grid grid-cols-3 gap-1 rounded-lg bg-[#eef0ec] p-1"
              >
                {STOCK_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={mode === m.id}
                    disabled={saving}
                    onClick={() => changeMode(m.id)}
                    className={cn(
                      "h-9 rounded-md text-[13px] font-bold transition-colors disabled:opacity-60",
                      mode === m.id
                        ? "bg-white text-[#0f5a22] shadow-sm"
                        : "text-[#46514a] hover:text-[#1b2320]",
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="inventory-quantity"
                  className="mb-1.5 block text-[13px] font-semibold text-[#2b332f]"
                >
                  {mode === "set" ? "New stock quantity" : mode === "add" ? "Units to add" : "Units to remove"}
                </label>
                <Input
                  id="inventory-quantity"
                  autoFocus
                  inputMode="numeric"
                  placeholder="0"
                  className="h-10 rounded-lg border-[#cfd6d0] bg-white text-[15px]"
                  value={quantity}
                  disabled={saving}
                  aria-invalid={quantityError ? true : undefined}
                  onChange={(e) =>
                    setQuantity(e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 7))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void onSaveStock();
                  }}
                />
                <p className="mt-1.5 text-[13px] text-[#46514a]">
                  {STOCK_MODES.find((m) => m.id === mode)?.hint}
                </p>
                {quantityError ? (
                  <p role="alert" className="mt-1 text-[13px] font-medium text-[#b42318]">
                    {quantityError}
                  </p>
                ) : null}
              </div>

              {newStock != null && !quantityError && (mode !== "set" || newStock !== editing.stock) ? (
                <p className="rounded-lg bg-[#eef6ee] px-3 py-2 text-[14px] font-semibold text-[#0f5a22]">
                  New stock will be {newStock} (currently {editing.stock})
                </p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter className="mt-4 gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-[38px] rounded-lg border-[#cfd6d0] bg-white px-5 text-[15px] font-bold text-[#1b2320]"
              disabled={saving}
              onClick={closeEdit}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className={primaryBtn}
              disabled={saving || !canSave}
              onClick={() => void onSaveStock()}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CrmListPage>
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
