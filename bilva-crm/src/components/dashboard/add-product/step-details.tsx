"use client";

import { Check, Lock } from "lucide-react";
import {
  DESIGNS,
  FINISHES,
  PURITIES,
  SHAPES,
  type WizardMetal,
  type WizardProduct,
} from "@/components/dashboard/add-product/types";
import { WizardSelect } from "@/components/dashboard/add-product/wizard-select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type DetailsForm = {
  purity: string;
  metalWeightG: string;
  finish: string;
  design: string;
  shape: string;
  hsn: string;
  hallmarkRef: string;
  stock: string;
  lowStockAt: string;
  inStock: boolean;
  packWeight: string;
  packLengthCm: string;
  packWidthCm: string;
  packHeightCm: string;
};

export function detailsFromProduct(
  p?: WizardProduct | null,
  metal: WizardMetal = "Gold",
): DetailsForm {
  const purities = PURITIES[metal];
  return {
    purity: p?.purity || purities[0]!,
    metalWeightG: p?.metalWeightG != null ? String(p.metalWeightG) : "",
    finish: p?.finish || FINISHES[0]!,
    design: p?.design || DESIGNS[0]!,
    shape: p?.shape || SHAPES[0]!,
    hsn: p?.hsn || "",
    hallmarkRef: p?.hallmarkRef || "",
    stock: p?.stock != null ? String(p.stock) : "0",
    lowStockAt: p?.lowStockAt != null ? String(p.lowStockAt) : "10",
    inStock: p?.inStock ?? true,
    packWeight: p?.packWeight != null ? String(p.packWeight) : "",
    packLengthCm: p?.packLengthCm != null ? String(p.packLengthCm) : "",
    packWidthCm: p?.packWidthCm != null ? String(p.packWidthCm) : "",
    packHeightCm: p?.packHeightCm != null ? String(p.packHeightCm) : "",
  };
}

export function StepDetails({
  metal,
  productName,
  sku,
  form,
  onChange,
  errors,
}: {
  metal: WizardMetal;
  productName: string;
  sku: string;
  form: DetailsForm;
  onChange: (patch: Partial<DetailsForm>) => void;
  errors: Partial<Record<keyof DetailsForm, string>>;
}) {
  const weightOk = Number(form.metalWeightG) > 0;
  const stockOk = Number(form.stock) >= 0 && form.stock !== "";
  const packOk = Number(form.packWeight) > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 xl:gap-10">
      <div className="max-w-[800px] space-y-7 rounded-[10px] border border-[#e3e7e0] bg-white p-5 shadow-[0_1px_3px_rgba(30,50,30,0.04)] sm:p-6">
        <section>
          <h2 className="mb-3 text-[20px] font-extrabold text-[#0d3d1f]">Metal & design</h2>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
            <Field label="Metal">
              <div className="relative">
                <Input
                  value={metal}
                  disabled
                  className="h-[46px] rounded-[6px] bg-[#eceeed] pr-10 text-[15px] font-semibold"
                />
                <Lock className="absolute right-3 top-3 h-5 w-5 text-[#6b756f]" />
              </div>
            </Field>
            <Field label="Purity">
              <WizardSelect
                value={form.purity}
                onValueChange={(purity) => onChange({ purity })}
                options={PURITIES[metal]}
              />
            </Field>
            <Field label="Net metal weight" error={errors.metalWeightG}>
              <div className="relative">
                <Input
                  value={form.metalWeightG}
                  onChange={(e) => onChange({ metalWeightG: e.target.value })}
                  className="h-[46px] rounded-[6px] pr-10 text-[15px] font-semibold"
                  inputMode="decimal"
                />
                <span className="absolute right-3 top-3 text-[14px] font-semibold text-[#4a564f]">
                  g
                </span>
              </div>
            </Field>
            <Field label="Finish">
              <WizardSelect
                value={form.finish}
                onValueChange={(finish) => onChange({ finish })}
                options={FINISHES}
              />
            </Field>
            <Field label="Design">
              <WizardSelect
                value={form.design}
                onValueChange={(design) => onChange({ design })}
                options={DESIGNS}
              />
            </Field>
            <Field label="Shape">
              <WizardSelect
                value={form.shape}
                onValueChange={(shape) => onChange({ shape })}
                options={SHAPES}
              />
            </Field>
            <Field label="HSN code">
              <Input
                value={form.hsn}
                inputMode="numeric"
                onChange={(e) => onChange({ hsn: e.target.value })}
              />
            </Field>
            <Field label="Hallmark / assay reference" className="sm:col-span-2">
              <Input
                value={form.hallmarkRef}
                onChange={(e) => onChange({ hallmarkRef: e.target.value })}
                placeholder="Enter certificate ID"
                className="h-[46px] rounded-[6px] text-[15px] font-semibold"
              />
            </Field>
          </div>
        </section>

        <section className="border-t border-[#dde3df] pt-6">
          <h2 className="mb-3 text-[22px] font-bold text-[#0d3d1f]">Inventory</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Available quantity" error={errors.stock}>
              <Input
                value={form.stock}
                onChange={(e) => onChange({ stock: e.target.value })}
                className="h-10 rounded-md"
                inputMode="numeric"
              />
            </Field>
            <Field label="Low-stock alert at">
              <Input
                value={form.lowStockAt}
                onChange={(e) => onChange({ lowStockAt: e.target.value })}
                className="h-10 rounded-md"
                inputMode="numeric"
              />
            </Field>
            <Field label="Product availability">
              <div className="flex h-10 items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.inStock}
                  onClick={() => onChange({ inStock: !form.inStock })}
                  className={cn(
                    "relative h-8 w-[54px] rounded-full transition-colors",
                    form.inStock ? "bg-[#0f5a22]" : "bg-[#b5bdb8]",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-1 h-[24px] w-[24px] rounded-full bg-white transition-transform",
                      form.inStock ? "left-7" : "left-1",
                    )}
                  />
                </button>
                <span className="text-[15px]">{form.inStock ? "In stock" : "Out of stock"}</span>
              </div>
            </Field>
          </div>
        </section>

        <section className="border-t border-[#dde3df] pt-6">
          <h2 className="mb-3 text-[22px] font-bold text-[#0d3d1f]">Packed shipment</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="Packed weight" error={errors.packWeight}>
              <div className="relative">
                <Input
                  value={form.packWeight}
                  onChange={(e) => onChange({ packWeight: e.target.value })}
                  className="h-10 rounded-md pr-10"
                  inputMode="decimal"
                />
                <span className="absolute right-3 top-2.5 text-[14px] text-[#4a564f]">g</span>
              </div>
            </Field>
            <Field label="Length">
              <div className="relative">
                <Input
                  value={form.packLengthCm}
                  onChange={(e) => onChange({ packLengthCm: e.target.value })}
                  className="h-10 rounded-md pr-12"
                  inputMode="decimal"
                />
                <span className="absolute right-3 top-2.5 text-[14px] text-[#4a564f]">cm</span>
              </div>
            </Field>
            <Field label="Width">
              <div className="relative">
                <Input
                  value={form.packWidthCm}
                  onChange={(e) => onChange({ packWidthCm: e.target.value })}
                  className="h-10 rounded-md pr-12"
                  inputMode="decimal"
                />
                <span className="absolute right-3 top-2.5 text-[14px] text-[#4a564f]">cm</span>
              </div>
            </Field>
            <Field label="Height">
              <div className="relative">
                <Input
                  value={form.packHeightCm}
                  onChange={(e) => onChange({ packHeightCm: e.target.value })}
                  className="h-10 rounded-md pr-12"
                  inputMode="decimal"
                />
                <span className="absolute right-3 top-2.5 text-[14px] text-[#4a564f]">cm</span>
              </div>
            </Field>
          </div>
        </section>
      </div>

      <aside className="sticky top-4 rounded-xl border border-[#d9dfdb] bg-white p-5 shadow-sm">
        <div className="flex gap-4 border-b border-[#e3e8e5] pb-4">
          <div className="grid h-[100px] w-[100px] place-items-center rounded-lg bg-[linear-gradient(135deg,#f6efe0,#d9c8a4)]">
            <div
              className={cn(
                "h-16 w-16 rounded-full",
                metal === "Gold"
                  ? "bg-[radial-gradient(circle_at_35%_30%,#ffe9a0,#e2ae2c_55%,#a8730c)]"
                  : "bg-[radial-gradient(circle_at_35%_30%,#fff,#c3c7ca_55%,#868b8f)]",
              )}
            />
          </div>
          <div>
            <div className="text-[20px] font-bold leading-tight">{productName || "Product"}</div>
            <div className="mt-1 text-[14px] text-[#4a564f]">{sku || "—"}</div>
          </div>
        </div>
        <ul className="space-y-3 border-b border-[#e3e8e5] py-4 text-[15px]">
          <CheckRow ok={!!form.purity}>{form.purity} purity</CheckRow>
          <CheckRow ok={weightOk}>
            {weightOk ? `${form.metalWeightG} g metal weight` : "Metal weight"}
          </CheckRow>
          <CheckRow ok={stockOk}>
            {stockOk ? `${form.stock} available` : "Available quantity"}
          </CheckRow>
          <CheckRow ok={packOk}>
            {packOk ? `${form.packWeight} g packed weight` : "Packed weight"}
          </CheckRow>
        </ul>
        <div className="mt-4 flex gap-3 rounded-lg bg-[#dff1da] p-3 text-[14px] leading-snug text-[#1d3a27]">
          Certification and product photos come in Step 4.
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  error,
  children,
  className,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-2 block text-[14px] font-bold text-[#2b332f]">{label}</label>
      {children}
      {error ? <p className="mt-1 text-[12px] text-[#d92d20]">{error}</p> : null}
    </div>
  );
}

function CheckRow({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-3", !ok && "text-[#6b756f]")}>
      <span
        className={cn(
          "grid h-7 w-7 place-items-center rounded-full",
          ok ? "bg-[#d5ecd0] text-[#0f5a22]" : "bg-[#e4e8e5] text-[#8a918b]",
        )}
      >
        <Check className="h-4 w-4" strokeWidth={2.6} />
      </span>
      {children}
    </li>
  );
}
