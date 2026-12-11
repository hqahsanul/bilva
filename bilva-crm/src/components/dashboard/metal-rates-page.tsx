"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  listMetalRates,
  seedMetalRates,
  upsertMetalRate,
  type CrmMetalRate,
} from "@/lib/crm-api";
import { cn } from "@/lib/utils";

type RateFormMode = "add" | "edit";

type RateFormState = {
  metal: string;
  purity: string;
  ratePerGram: string;
};

const EMPTY_FORM: RateFormState = {
  metal: "Gold",
  purity: "",
  ratePerGram: "",
};

function formatRate(value: number) {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function MetalRatesPage() {
  const [items, setItems] = useState<CrmMetalRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formMode, setFormMode] = useState<RateFormMode>("add");
  const [editing, setEditing] = useState<CrmMetalRate | null>(null);
  const [form, setForm] = useState<RateFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMetalRates();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load metal rates");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openAdd() {
    setFormMode("add");
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(row: CrmMetalRate) {
    setFormMode("edit");
    setEditing(row);
    setForm({
      metal: row.metal,
      purity: row.purity,
      ratePerGram: String(row.ratePerGram),
    });
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
  }

  async function onSeed() {
    setSeeding(true);
    try {
      const res = await seedMetalRates();
      toast.success(`Seeded ${res.created} rates (${res.skipped} already present)`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Seed failed");
    } finally {
      setSeeding(false);
    }
  }

  async function onSaveForm() {
    const ratePerGram = Number(form.ratePerGram);
    if (!form.purity.trim()) {
      toast.error("Enter a purity");
      return;
    }
    if (!Number.isFinite(ratePerGram) || ratePerGram <= 0) {
      toast.error("Enter a valid rate per gram");
      return;
    }

    setSaving(true);
    try {
      await upsertMetalRate({
        metal: form.metal,
        purity: form.purity.trim(),
        ratePerGram,
        currency: editing?.currency || "INR",
      });
      toast.success(formMode === "add" ? "Metal rate added" : "Metal rate updated");
      closeDialog();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const primaryBtn =
    "h-[38px] gap-3 rounded-lg bg-[#0f5a22] px-5 text-[15px] font-bold text-white shadow-[0_2px_6px_rgba(15,90,34,0.25)] hover:bg-[#0b4a1b]";

  return (
    <CrmListPage
      title="Metal Rates"
      subtitle="Live lock rates for gold and silver pricing"
      actions={
        <div className="flex flex-wrap gap-3.5">
          <Button
            type="button"
            className={primaryBtn}
            disabled={seeding}
            onClick={() => void onSeed()}
          >
            <RefreshCw
              className={cn("h-5 w-5", seeding && "animate-spin")}
              strokeWidth={1.7}
            />
            {seeding ? "Seeding…" : "Seed"}
          </Button>
          <Button type="button" className={primaryBtn} onClick={openAdd}>
            <Plus className="h-5 w-5" strokeWidth={1.7} />
            Add rate
          </Button>
        </div>
      }
    >
      <div className="-m-4 overflow-hidden sm:-m-5">
        <div className="overflow-x-auto">
          <Table className="min-w-[720px]">
            <TableHeader>
              <TableRow className="border-0 hover:bg-transparent">
                {["Metal", "Purity", "Rate / g", "Updated", "By", "Action"].map((h) => (
                  <TableHead
                    key={h}
                    className="h-16 bg-[#f2f3f0] px-4 py-3 text-[15px] font-bold leading-[1.3] text-[#1b2320]"
                  >
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-[14px] text-[#46514a]">
                    Loading metal rates…
                  </TableCell>
                </TableRow>
              ) : null}

              {!loading && items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-[14px] text-[#46514a]">
                    No rates yet. Click <b>Seed</b> or <b>Add rate</b> to get started.
                  </TableCell>
                </TableRow>
              ) : null}

              {items.map((row) => (
                <TableRow
                  key={row.id}
                  className="border-[#eceee9] hover:bg-[#f8faf8]"
                >
                  <TableCell className="h-[70px] px-4 py-2.5 text-[15px] font-semibold text-[#1b2320]">
                    {row.metal}
                  </TableCell>
                  <TableCell className="h-[70px] px-4 py-2.5 text-[15px] font-medium text-[#1b2320]">
                    {row.purity}
                  </TableCell>
                  <TableCell className="h-[70px] px-4 py-2.5 text-[17px] font-extrabold text-[#1b2320]">
                    ₹{formatRate(row.ratePerGram)}
                  </TableCell>
                  <TableCell className="h-[70px] px-4 py-2.5 text-[14.5px] font-medium text-[#33403a]">
                    {row.updatedAt || "—"}
                  </TableCell>
                  <TableCell className="h-[70px] px-4 py-2.5">
                    {row.updatedBy ? (
                      <span className="inline-flex rounded-full border border-[#d5dbd4] bg-[#f4f5f2] px-3 py-1 text-[13px] font-semibold text-[#2b332f]">
                        {row.updatedBy}
                      </span>
                    ) : (
                      <span className="text-[14.5px] text-[#46514a]">—</span>
                    )}
                  </TableCell>
                  <TableCell className="h-[70px] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => openEdit(row)}
                      className="inline-flex items-center gap-2.5 text-[15px] font-bold text-[#0f5a22] hover:underline"
                    >
                      Edit
                      <Pencil className="h-4 w-4" strokeWidth={1.8} />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) closeDialog();
          else setDialogOpen(true);
        }}
      >
        <DialogContent className="max-w-md rounded-[12px] border-[#e3e7e0] bg-[#fafbf8] p-6 shadow-[0_8px_30px_rgba(30,50,30,0.12)]">
          <DialogHeader>
            <DialogTitle className="text-[22px] font-extrabold tracking-[-0.02em] text-[#1b2320]">
              {formMode === "add" ? "Add metal rate" : "Edit metal rate"}
            </DialogTitle>
            <DialogDescription className="text-[14px] text-[#46514a]">
              {formMode === "add"
                ? "Create a lock rate for gold or silver pricing."
                : `Update the live rate for ${editing?.metal ?? ""} · ${editing?.purity ?? ""}.`}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 space-y-4">
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[#2b332f]">
                Metal
              </label>
              <Select
                value={form.metal}
                onValueChange={(metal) => setForm((f) => ({ ...f, metal }))}
                disabled={formMode === "edit"}
              >
                <SelectTrigger
                  className={cn(
                    "h-10 rounded-lg border-[#cfd6d0] bg-white text-[15px]",
                    formMode === "edit" && "opacity-70",
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Gold">Gold</SelectItem>
                  <SelectItem value="Silver">Silver</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[#2b332f]">
                Purity
              </label>
              <Input
                className="h-10 rounded-lg border-[#cfd6d0] bg-white text-[15px]"
                placeholder="e.g. 24K (999)"
                value={form.purity}
                disabled={formMode === "edit"}
                onChange={(e) => setForm((f) => ({ ...f, purity: e.target.value }))}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-[#2b332f]">
                Rate / gram (₹)
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold text-[#3d4642]">₹</span>
                <Input
                  className="h-10 rounded-lg border-[#cfd6d0] bg-white text-[15px]"
                  inputMode="decimal"
                  placeholder="e.g. 12234"
                  value={form.ratePerGram}
                  onChange={(e) => setForm((f) => ({ ...f, ratePerGram: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void onSaveForm();
                  }}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="mt-4 gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-[38px] rounded-lg border-[#cfd6d0] bg-white px-5 text-[15px] font-bold text-[#1b2320]"
              disabled={saving}
              onClick={closeDialog}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className={primaryBtn}
              disabled={saving}
              onClick={() => void onSaveForm()}
            >
              {saving ? "Saving…" : formMode === "add" ? "Add rate" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CrmListPage>
  );
}
