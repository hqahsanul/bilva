"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmListPage } from "@/components/dashboard/crm-list-page";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createOffer, listOffers, patchOffer, type CrmOffer } from "@/lib/crm-api";

const field =
  "h-11 w-full rounded-[10px] border border-[#c5cfc6] bg-white px-3.5 text-[14px] font-medium text-[#1b2320] shadow-[0_1px_2px_rgba(22,48,40,0.05)] outline-none placeholder:font-normal placeholder:text-[#8b968e] hover:border-[#9aab9e] focus:border-[#0f5a22] focus:ring-2 focus:ring-[#0f5a22]/15";

const empty = {
  code: "",
  title: "",
  detail: "",
  discountType: "percent" as "percent" | "amount",
  discountValue: "",
  minSubtotal: "0",
};

export function OffersPage() {
  const [items, setItems] = useState<CrmOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(empty);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await listOffers();
      setItems(res.items);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load offers");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await createOffer({
        code: draft.code.trim(),
        title: draft.title.trim(),
        detail: draft.detail.trim(),
        discountType: draft.discountType,
        discountValue: Number(draft.discountValue),
        minSubtotal: Number(draft.minSubtotal || 0),
        active: true,
      });
      setDraft(empty);
      toast.success("Offer saved");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the offer");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(offer: CrmOffer) {
    try {
      await patchOffer(offer.id, { active: !offer.active });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <CrmListPage
      title="Offers"
      subtitle="Codes shown on the bag and applied at checkout"
    >
      <form onSubmit={(e) => void onCreate(e)} className="mb-6 grid gap-3 sm:grid-cols-6">
        <input
          required
          value={draft.code}
          onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value.toUpperCase() }))}
          placeholder="Code"
          className={`${field} uppercase`}
        />
        <input
          required
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="Title"
          className={`${field} sm:col-span-2`}
        />
        <input
          value={draft.detail}
          onChange={(e) => setDraft((d) => ({ ...d, detail: e.target.value }))}
          placeholder="Detail"
          className={field}
        />
        <Select
          value={draft.discountType}
          onValueChange={(value) =>
            setDraft((d) => ({ ...d, discountType: value as "percent" | "amount" }))
          }
        >
          <SelectTrigger className="h-11 w-full rounded-[10px] border-[#c5cfc6] bg-white px-3.5 text-[14px] font-medium text-[#1b2320] shadow-[0_1px_2px_rgba(22,48,40,0.05)] hover:border-[#9aab9e] focus:ring-2 focus:ring-[#0f5a22]/15 data-[state=open]:border-[#0f5a22]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-[10px] border-[#c5cfc6] bg-white shadow-[0_8px_24px_rgba(22,48,40,0.12)]">
            <SelectItem value="percent" className="cursor-pointer rounded-[8px] py-2 font-medium focus:bg-[#eef4ea] focus:text-[#0f5a22]">
              Percent
            </SelectItem>
            <SelectItem value="amount" className="cursor-pointer rounded-[8px] py-2 font-medium focus:bg-[#eef4ea] focus:text-[#0f5a22]">
              Amount (₹)
            </SelectItem>
          </SelectContent>
        </Select>
        <input
          required
          inputMode="decimal"
          value={draft.discountValue}
          onChange={(e) => setDraft((d) => ({ ...d, discountValue: e.target.value }))}
          placeholder="Value"
          className={field}
        />
        <input
          inputMode="decimal"
          value={draft.minSubtotal}
          onChange={(e) => setDraft((d) => ({ ...d, minSubtotal: e.target.value }))}
          placeholder="Minimum subtotal"
          className={field}
        />
        <Button type="submit" disabled={saving} className="h-11 rounded-[10px] bg-[#0f5a22] text-white hover:bg-[#0c4a1c]">
          {saving ? "Saving…" : "Add offer"}
        </Button>
      </form>
      {loading ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">Loading…</p>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#3d4642]">No offers yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {["Code", "Offer", "Discount", "Minimum", "Status", ""].map((h) => (
                <TableHead key={h} className="bg-[#f1f2ef] font-extrabold text-[#1b2320]">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((offer) => (
              <TableRow key={offer.id}>
                <TableCell className="font-semibold">{offer.code}</TableCell>
                <TableCell>
                  {offer.title}
                  {offer.detail ? <p className="text-[#5c6b62]">{offer.detail}</p> : null}
                </TableCell>
                <TableCell>
                  {offer.discountType === "percent" ? `${offer.discountValue}%` : `₹${offer.discountValue}`}
                </TableCell>
                <TableCell>{offer.minSubtotal ? `₹${offer.minSubtotal}` : "—"}</TableCell>
                <TableCell>{offer.active ? "Active" : "Off"}</TableCell>
                <TableCell>
                  <button type="button" className="underline" onClick={() => void toggle(offer)}>
                    {offer.active ? "Turn off" : "Turn on"}
                  </button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CrmListPage>
  );
}
