"use client";

import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import {
  formatInr,
  formatInrPlain,
  type PricingBreakdown,
  type SaleMode,
  type WizardProduct,
} from "@/components/dashboard/add-product/types";
import { DateTimePicker } from "@/components/dashboard/date-time-picker";
import { previewProductPricing } from "@/lib/crm-api";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PricingForm = {
  metalRatePerGram: string;
  convenienceFee: string;
  packagingFee: string;
  insuranceCost: string;
  insuranceCoveredByBilva: boolean;
  shippingFee: string;
  saleEnabled: boolean;
  discountPercent: string;
  saleStarts: string;
  saleEnds: string;
  saleMode: SaleMode;
};

export function pricingFromProduct(p?: WizardProduct | null, fallbackRate = 0): PricingForm {
  return {
    metalRatePerGram:
      p?.metalRatePerGram != null ? String(p.metalRatePerGram) : String(fallbackRate),
    convenienceFee: String(p?.convenienceFee ?? 250),
    packagingFee: String(p?.packagingFee ?? 150),
    insuranceCost: String(p?.insuranceCost ?? 200),
    insuranceCoveredByBilva: p?.insuranceCoveredByBilva ?? true,
    shippingFee: String(p?.shippingFee ?? 0),
    saleEnabled: p?.saleEnabled ?? false,
    discountPercent: String(p?.discountPercent ?? 0),
    saleStarts: p?.saleStarts ? toLocalInput(p.saleStarts) : "",
    saleEnds: p?.saleEnds ? toLocalInput(p.saleEnds) : "",
    saleMode: (p?.saleMode as SaleMode) || "schedule",
  };
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function StepPricing({
  metalLabel,
  metalWeightG,
  form,
  onChange,
  breakdown,
  setBreakdown,
}: {
  metalLabel: string;
  metalWeightG: number;
  form: PricingForm;
  onChange: (patch: Partial<PricingForm>) => void;
  breakdown: PricingBreakdown | null;
  setBreakdown: (b: PricingBreakdown | null) => void;
}) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const rate = Number(form.metalRatePerGram);
      const weight = metalWeightG;
      if (!(rate > 0 && weight > 0)) {
        setBreakdown(null);
        return;
      }
      setBusy(true);
      void previewProductPricing({
        metalWeightG: weight,
        metalRatePerGram: rate,
        convenienceFee: Number(form.convenienceFee) || 0,
        packagingFee: Number(form.packagingFee) || 0,
        insuranceCost: Number(form.insuranceCost) || 0,
        insuranceCoveredByBilva: form.insuranceCoveredByBilva,
        shippingFee: Number(form.shippingFee) || 0,
        discountPercent:
          form.saleEnabled &&
          (form.saleMode === "immediate" ||
            ((!form.saleStarts || +new Date(form.saleStarts) <= Date.now()) &&
              (!form.saleEnds || +new Date(form.saleEnds) > Date.now())))
            ? Number(form.discountPercent) || 0
            : 0,
      })
        .then(setBreakdown)
        .catch(() => {
          // Local fallback if API not ready yet
          const base = weight * rate;
          const insuranceInMrp = form.insuranceCoveredByBilva ? 0 : Number(form.insuranceCost) || 0;
          const taxable =
            base +
            (Number(form.convenienceFee) || 0) +
            (Number(form.packagingFee) || 0) +
            insuranceInMrp +
            (Number(form.shippingFee) || 0);
          const gst = taxable * 0.03;
          const mrp = taxable + gst;
          const discPct =
            form.saleEnabled &&
            (form.saleMode === "immediate" ||
              ((!form.saleStarts || +new Date(form.saleStarts) <= Date.now()) &&
                (!form.saleEnds || +new Date(form.saleEnds) > Date.now())))
              ? Number(form.discountPercent) || 0
              : 0;
          const discountAmount = (mrp * discPct) / 100;
          setBreakdown({
            baseMetalValue: round2(base),
            convenienceFee: Number(form.convenienceFee) || 0,
            packagingFee: Number(form.packagingFee) || 0,
            insuranceInMrp,
            shippingFee: Number(form.shippingFee) || 0,
            taxableSubtotal: round2(taxable),
            gst: round2(gst),
            gstPercent: 3,
            mrp: round2(mrp),
            discountPercent: discPct,
            discountAmount: round2(discountAmount),
            sellingPrice: round2(mrp - discountAmount),
          });
        })
        .finally(() => setBusy(false));
    }, 250);
    return () => clearTimeout(t);
  }, [form, metalWeightG, setBreakdown]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-4">
        <section className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[22px] font-bold text-[#0d3d1f]">Metal rate</h2>
            <span className="rounded-full bg-[#dff2d9] px-3 py-1 text-[13px] font-medium text-[#1d3a27]">
              Configured rate feed
            </span>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
            <div>
              <div className="text-[22px] font-bold">
                {metalLabel} · ₹{formatInrPlain(Number(form.metalRatePerGram) || 0)} / g
              </div>
              <label className="mt-3 block text-[13px] text-[#3c4640]">Metal net weight</label>
              <Input
                value={`${metalWeightG.toFixed(3)} g`}
                disabled
                className="mt-1 h-10 bg-[#eceeed]"
              />
            </div>
            <div className="hidden h-16 w-px bg-[#d3d9d5] sm:block" />
            <div>
              <span className="text-[13px] text-[#3c4640]">Calculated base metal value</span>
              <div className="mt-1 rounded-md bg-[#d8f1d1] px-4 py-2 text-[22px] font-bold text-[#0d3d1f]">
                {breakdown ? formatInr(breakdown.baseMetalValue) : "—"}
              </div>
            </div>
          </div>
          <Field label="Rate (₹ / g)" className="mt-4 max-w-xs">
            <Input
              disabled
              value={form.metalRatePerGram}
              onChange={(e) => onChange({ metalRatePerGram: e.target.value })}
              className="h-10"
              inputMode="decimal"
            />
          </Field>
        </section>

        <section className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <h2 className="text-[22px] font-bold text-[#0d3d1f]">Additional charges</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <MoneyField
              label="Convenience fee"
              value={form.convenienceFee}
              onChange={(v) => onChange({ convenienceFee: v })}
            />
            <MoneyField
              label="Packaging fee"
              value={form.packagingFee}
              onChange={(v) => onChange({ packagingFee: v })}
            />
            <div>
              <label className="mb-2 block text-[14px] font-semibold">Insurance cost</label>
              <div className="flex flex-wrap items-center gap-4">
                <MoneyInput
                  value={form.insuranceCost}
                  onChange={(v) => onChange({ insuranceCost: v })}
                  className="w-[180px]"
                />
                <Toggle
                  checked={form.insuranceCoveredByBilva}
                  onChange={(v) => onChange({ insuranceCoveredByBilva: v })}
                  label="Covered by Bilva"
                />
              </div>
              <p className="mt-2 text-[13px] text-[#3c4640]">
                When covered by Bilva, insurance is excluded from customer MRP.
              </p>
            </div>
            <MoneyField
              label="Shipping fee"
              value={form.shippingFee}
              onChange={(v) => onChange({ shippingFee: v })}
            />
          </div>
        </section>

        <section className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <h2 className="text-[22px] font-bold text-[#0d3d1f]">Discount & schedule</h2>
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <Toggle
              checked={form.saleEnabled}
              onChange={(v) => onChange({ saleEnabled: v })}
              label="Enable sale price"
              bold
            />
            <div className={cn("flex items-center gap-3", !form.saleEnabled && "opacity-50")}>
              <span className="text-[15px]">Discount</span>
              <div className="flex h-10 w-[140px] overflow-hidden rounded-md border border-[#cfd6d2]">
                <input
                  disabled={!form.saleEnabled}
                  value={form.discountPercent}
                  onChange={(e) => onChange({ discountPercent: e.target.value })}
                  className="w-full px-3 text-[16px] outline-none"
                  inputMode="decimal"
                />
                <span className="grid w-11 place-items-center border-l border-[#cfd6d2] bg-[#eceeed]">
                  %
                </span>
              </div>
            </div>
          </div>
          <div
            className={cn(
              "mt-4 grid gap-4 sm:grid-cols-2",
              !form.saleEnabled && "pointer-events-none opacity-50",
            )}
          >
            <Field label="Sale starts">
              <DateTimePicker
                value={form.saleStarts}
                onChange={(saleStarts) => onChange({ saleStarts })}
                placeholder="Select start date & time"
              />
            </Field>
            <Field label="Sale ends">
              <DateTimePicker
                value={form.saleEnds}
                onChange={(saleEnds) => onChange({ saleEnds })}
                placeholder="Select end date & time"
              />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-[15px]">
              <input
                type="radio"
                checked={form.saleMode === "schedule"}
                onChange={() => onChange({ saleMode: "schedule" })}
                className="h-4 w-4 accent-[#0f5a22]"
              />
              Follow schedule
            </label>
            <label className="flex items-center gap-2 text-[15px]">
              <input
                type="radio"
                checked={form.saleMode === "immediate"}
                onChange={() => onChange({ saleMode: "immediate" })}
                className="h-4 w-4 accent-[#0f5a22]"
              />
              Activate immediately
            </label>
            <button
              type="button"
              disabled={!form.saleEnabled}
              onClick={() => onChange({ saleEnabled: false, discountPercent: "0" })}
              className="ml-auto h-9 rounded-md border border-[#cfd6d2] bg-[#eaf3e6] px-4 text-[14px] font-medium disabled:opacity-50"
            >
              Stop sale now
            </button>
          </div>
        </section>
      </div>

      <aside className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-[24px] font-bold text-[#0d3d1f]">Customer price preview</h2>
        {busy && !breakdown ? (
          <p className="text-[14px] text-[#4a564f]">Calculating…</p>
        ) : breakdown ? (
          <>
            <Row label="Base metal value" value={formatInr(breakdown.baseMetalValue)} />
            <Row label="Convenience fee" value={formatInr(breakdown.convenienceFee)} />
            <Row label="Packaging fee" value={formatInr(breakdown.packagingFee)} />
            <Row
              label="Insurance / Shipping"
              value={formatInr(breakdown.insuranceInMrp + breakdown.shippingFee)}
            />
            <div className="my-3 border-t border-[#d3d9d5]" />
            <Row label="Taxable subtotal" value={formatInr(breakdown.taxableSubtotal)} bold />
            <Row label={`GST ${breakdown.gstPercent}%`} value={formatInr(breakdown.gst)} />
            <Row label="MRP" value={formatInr(breakdown.mrp)} bold />
            {breakdown.discountPercent > 0 ? (
              <Row
                label={`Sale discount ${breakdown.discountPercent}%`}
                value={`−${formatInr(breakdown.discountAmount)}`}
                accent
              />
            ) : null}
            <div className="mt-4 flex items-center justify-between rounded-lg bg-[#dff2d9] px-4 py-3 text-[22px] font-bold text-[#0d3d1f]">
              <span>Selling price</span>
              <span className="text-[28px]">{formatInr(breakdown.sellingPrice)}</span>
            </div>
            <p className="mt-2 text-[13px] text-[#3c4640]">Inclusive of GST. Rounded to paise.</p>
          </>
        ) : (
          <p className="text-[14px] text-[#4a564f]">
            Enter metal weight and rate to preview price.
          </p>
        )}
        <div className="mt-4 flex items-center gap-3 rounded-lg bg-[#dff2d9] px-4 py-3 text-[15px] font-medium">
          <Info className="h-6 w-6 shrink-0 text-[#0f5a22]" />
          Price updates as you edit fees and discounts.
        </div>
      </aside>
    </div>
  );
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-2 block text-[14px] font-semibold">{label}</label>
      {children}
    </div>
  );
}

function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <MoneyInput value={value} onChange={onChange} />
    </Field>
  );
}

function MoneyInput({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-10 items-center gap-2 rounded-md border border-[#cfd6d2] px-3",
        className,
      )}
    >
      <span className="text-[15px]">₹</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-0 outline-none"
        inputMode="decimal"
      />
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  bold,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-7 w-11 rounded-full transition-colors",
          checked ? "bg-[#14672f]" : "bg-[#b5bdb8]",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white transition-transform",
            checked ? "left-[22px]" : "left-0.5",
          )}
        />
      </button>
      <span className={cn("text-[14px]", bold && "text-[15px] font-semibold")}>{label}</span>
    </div>
  );
}

function Row({
  label,
  value,
  bold,
  accent,
}: {
  label: string;
  value: string;
  bold?: boolean;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "mb-1 flex justify-between text-[15px]",
        bold && "text-[16px] font-bold",
        accent && "font-semibold text-[#14672f]",
      )}
    >
      <span>{label}</span>
      <b className={cn("font-medium", bold && "font-bold", accent && "font-semibold")}>{value}</b>
    </div>
  );
}
