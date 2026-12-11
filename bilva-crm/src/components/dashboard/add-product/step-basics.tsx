"use client";

import { useEffect, useRef, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import {
  COLLECTIONS,
  PRODUCT_TYPES,
  skuPrefixForProductType,
  type WizardMetal,
  type WizardProduct,
} from "@/components/dashboard/add-product/types";
import { WizardSelect } from "@/components/dashboard/add-product/wizard-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listCategories, suggestNextSku, type CrmCategory } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

export type BasicsForm = {
  metal: WizardMetal;
  name: string;
  sku: string;
  productType: string;
  collection: string;
  shortDescription: string;
  tags: string[];
  featuredOnStorefront: boolean;
};

export function basicsFromProduct(p?: WizardProduct | null): BasicsForm {
  const metal = (p?.metal as WizardMetal) || "Gold";
  return {
    metal,
    name: p?.name ?? "",
    sku: p?.sku ?? "",
    productType: p?.productType || PRODUCT_TYPES[metal][0]!,
    collection: p?.collection || COLLECTIONS[0]!,
    shortDescription: p?.shortDescription ?? "",
    tags: p?.tags?.length ? [...p.tags] : [],
    featuredOnStorefront: !!p?.featuredOnStorefront,
  };
}

export function StepBasics({
  form,
  onChange,
  tagInput,
  setTagInput,
  errors,
  skuLocked = false,
}: {
  form: BasicsForm;
  onChange: (patch: Partial<BasicsForm>) => void;
  tagInput: string;
  setTagInput: (v: string) => void;
  errors: Partial<Record<keyof BasicsForm, string>>;
  /** True once the draft exists — SKU cannot change on the server. */
  skuLocked?: boolean;
}) {
  const [catalog, setCatalog] = useState<CrmCategory[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const [skuManual, setSkuManual] = useState(false);
  const [skuBusy, setSkuBusy] = useState(false);
  const requestId = useRef(0);

  async function fillSku(productType: string, force = false) {
    if (skuLocked) return;
    if (skuManual && !force) return;
    const id = ++requestId.current;
    setSkuBusy(true);
    try {
      const res = await suggestNextSku(productType);
      if (id !== requestId.current) return;
      onChange({ sku: res.sku });
      if (force) setSkuManual(false);
    } catch {
      if (id !== requestId.current) return;
      // Offline fallback: prefix only — admin can complete the number
      const prefix = skuPrefixForProductType(productType);
      if (!form.sku.startsWith(prefix)) onChange({ sku: `${prefix}001` });
    } finally {
      if (id === requestId.current) setSkuBusy(false);
    }
  }

  useEffect(() => {
    void listCategories()
      .then((res) => setCatalog(res.items.filter((item) => item.enabled)))
      .catch(() => setCatalog([]))
      .finally(() => setCatalogReady(true));
  }, []);

  const parents = catalog.filter((item) => !item.parentId);
  const useCatalog = catalogReady && parents.length > 0;
  const matchedChild = catalog.find((item) => item.parentId && item.name === form.productType);
  const matchedParent =
    (matchedChild ? parents.find((item) => item.id === matchedChild.parentId) : undefined) ||
    parents.find((item) => item.name === form.productType);
  const children = matchedParent ? catalog.filter((item) => item.parentId === matchedParent.id) : [];
  const types = useCatalog
    ? children.length
      ? children.map((item) => item.name)
      : matchedParent
        ? [matchedParent.name]
        : []
    : PRODUCT_TYPES[form.metal];

  useEffect(() => {
    if (!useCatalog || skuLocked) return;
    const names = new Set(catalog.map((item) => item.name));
    if (form.productType && !names.has(form.productType)) onChange({ productType: "" });
  }, [useCatalog, skuLocked, catalog, form.productType, onChange]);

  useEffect(() => {
    if (skuLocked) return;
    if (!form.productType) return;
    void fillSku(form.productType);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when type/metal changes
  }, [form.productType, form.metal, skuLocked]);

  function addTag(raw: string) {
    const t = raw.trim();
    if (!t || form.tags.includes(t)) return;
    onChange({ tags: [...form.tags, t] });
    setTagInput("");
  }

  const previewTitle = form.name.trim() || "Product name";
  const previewSub = [
    form.collection !== "No collection" ? form.collection : null,
    form.productType,
  ]
    .filter(Boolean)
    .join(" · ");

  const skuHint = skuLocked
    ? "SKU is locked after the draft is created"
    : `Auto from category · ${skuPrefixForProductType(form.productType)}###`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8 xl:gap-10">
      <div className="rounded-[10px] border border-[#e3e7e0] bg-white p-5 shadow-[0_1px_3px_rgba(30,50,30,0.04)] sm:p-6">
        <div className="mb-6 flex gap-2.5" role="group" aria-label="Metal">
          {(["Gold", "Silver"] as WizardMetal[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setSkuManual(false);
                onChange(
                  useCatalog
                    ? { metal: m }
                    : { metal: m, productType: PRODUCT_TYPES[m][0]! },
                );
              }}
              className={cn(
                "inline-flex h-[42px] min-w-[120px] items-center justify-center gap-2 rounded-[6px] border px-5 text-[15px] font-bold shadow-sm",
                form.metal === m
                  ? "border-[#0f5a22] bg-[#0f5a22] text-white"
                  : "border-[#c8cfcb] bg-white text-[#1b2320] hover:bg-[#f7f8f5]",
              )}
            >
              {form.metal === m ? <Check className="h-4 w-4" strokeWidth={2.4} /> : null}
              {m}
            </button>
          ))}
        </div>

        <div className="grid max-w-[820px] gap-5 sm:grid-cols-2 sm:gap-x-6">
          <Field label="Product name" required error={errors.name}>
            <Input
              value={form.name}
              onChange={(e) => onChange({ name: e.target.value })}
              className="h-[46px] rounded-[6px] border-[#c8cfcb] text-[15px] font-semibold"
            />
          </Field>
          <Field label="SKU" required error={errors.sku} hint={skuHint}>
            <div className="flex gap-2">
              <Input
                value={form.sku}
                disabled={skuLocked}
                onChange={(e) => {
                  setSkuManual(true);
                  onChange({ sku: e.target.value.toUpperCase() });
                }}
                className="h-[46px] rounded-[6px] border-[#c8cfcb] font-mono text-[15px] font-semibold"
              />
              {!skuLocked ? (
                <Button
                  type="button"
                  variant="outline"
                  title="Generate next SKU for this category"
                  className="h-[46px] w-[46px] shrink-0 rounded-[6px] border-[#c8cfcb] p-0"
                  disabled={skuBusy}
                  onClick={() => void fillSku(form.productType, true)}
                >
                  <RefreshCw className={cn("h-4 w-4", skuBusy && "animate-spin")} />
                </Button>
              ) : null}
            </div>
          </Field>
          {useCatalog ? (
            <Field label="Category" required>
              <WizardSelect
                value={matchedParent?.name ?? ""}
                onValueChange={(name) => {
                  const parent = parents.find((item) => item.name === name);
                  const kids = catalog.filter((item) => item.parentId === parent?.id);
                  const productType = kids[0]?.name ?? name;
                  setSkuManual(false);
                  onChange({ productType });
                }}
                options={parents.map((item) => item.name)}
                placeholder="Select category"
              />
            </Field>
          ) : null}
          {!useCatalog || children.length > 0 ? (
            <Field label={useCatalog ? "Subcategory" : "Product type"} required>
              <WizardSelect
                value={types.includes(form.productType) ? form.productType : ""}
                onValueChange={(productType) => {
                  setSkuManual(false);
                  onChange({ productType });
                }}
                options={types}
                placeholder={useCatalog ? "Select subcategory" : "Select product type"}
              />
            </Field>
          ) : null}
          <Field label="Collection">
            <WizardSelect
              value={form.collection}
              onValueChange={(collection) => onChange({ collection })}
              options={COLLECTIONS}
              placeholder="Select collection"
            />
          </Field>
          <Field label="Product short description" required error={errors.shortDescription} className="sm:col-span-2">
            <textarea
              value={form.shortDescription}
              onChange={(e) => onChange({ shortDescription: e.target.value })}
              rows={3}
              className="w-full rounded-[6px] border border-[#c8cfcb] px-4 py-3 text-[15px] font-medium outline-none focus:border-[#0f5a22] focus:ring-1 focus:ring-[#0f5a22]/25"
            />
          </Field>
          <Field label="Optional tags" className="sm:col-span-2">
            <div className="flex min-h-[80px] flex-wrap content-start gap-2 rounded-[6px] border border-[#c8cfcb] p-3 focus-within:border-[#0f5a22] focus-within:ring-1 focus-within:ring-[#0f5a22]/25">
              {form.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex h-8 items-center gap-2 rounded-[6px] bg-[#e1edda] px-3 text-[14px] font-semibold text-[#1d3a27]"
                >
                  {tag}
                  <button
                    type="button"
                    className="text-[#1d3a27]"
                    onClick={() => onChange({ tags: form.tags.filter((t) => t !== tag) })}
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                onBlur={() => addTag(tagInput)}
                className="min-w-[100px] flex-1 bg-transparent text-[15px] font-medium outline-none"
                placeholder="Add tag"
              />
            </div>
          </Field>
        </div>

        <div className="mt-8 border-t border-[#eef1ec] pt-6">
          <div className="mb-2 text-[15px] font-bold">Customer-facing title preview</div>
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex min-h-[120px] w-full max-w-[520px] items-center gap-4 rounded-[10px] border border-[#c8cfcb] bg-[#fafbf8] p-2.5">
              <MetalThumb metal={form.metal} type={form.productType} />
              <div>
                <div className="text-[22px] font-extrabold leading-tight text-[#0b261a]">{previewTitle}</div>
                <div className="mt-1 text-[15px] font-medium text-[#4a564f]">{previewSub}</div>
              </div>
            </div>
            <p className="max-w-[240px] text-[14px] font-medium text-[#4a564f]">
              This is how the product title appears in the store.
            </p>
          </div>
          <label className="mt-5 inline-flex cursor-pointer items-center gap-3 text-[15px] font-semibold">
            <input
              type="checkbox"
              checked={form.featuredOnStorefront}
              onChange={(e) => onChange({ featuredOnStorefront: e.target.checked })}
              className="h-5 w-5 accent-[#0f5a22]"
            />
            Feature on storefront
          </label>
        </div>
      </div>

      <aside className="h-fit rounded-[10px] border border-[#d9e8cc] bg-[#eaf3e5] p-5 lg:sticky lg:top-4">
        <h2 className="mb-4 text-[18px] font-extrabold text-[#0b261a]">Before you continue</h2>
        <ul className="space-y-3 text-[15px] font-medium">
          <Tip ok={form.name.trim().length >= 3}>Use a clear product name</Tip>
          <Tip ok={!!form.productType}>Choose the correct category</Tip>
          <Tip ok>You can add weight, purity and price next</Tip>
        </ul>
      </aside>
    </div>
  );
}

function Field({
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-2 block text-[14px] font-bold text-[#2b332f]">
        {label}
        {required ? <span className="ml-1 text-[#d92d20]">*</span> : null}
      </label>
      {children}
      {error ? <p className="mt-1 text-[13px] text-[#d92d20]">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-[12px] font-medium text-[#6b756f]">{hint}</p> : null}
    </div>
  );
}

function Tip({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={cn(
          "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full",
          ok ? "bg-[#cfe6c8] text-[#0f5a22]" : "bg-[#e4e8e5] text-[#8a918b]",
        )}
      >
        <Check className="h-4 w-4" strokeWidth={2.6} />
      </span>
      {children}
    </li>
  );
}

function MetalThumb({ metal, type }: { metal: WizardMetal; type: string }) {
  const bar = /bar/i.test(type);
  const gold = metal === "Gold";
  return (
    <div className="grid h-[100px] w-[130px] shrink-0 place-items-center rounded-lg bg-[linear-gradient(135deg,#f6efe0,#d9c8a4)]">
      {bar ? (
        <div
          className={cn(
            "flex h-14 w-20 flex-col items-center justify-center rounded-sm text-[10px] font-bold",
            gold
              ? "bg-[linear-gradient(135deg,#ffe9a0,#e4b232_50%,#a8730c)] text-[#a8730c]"
              : "bg-[linear-gradient(135deg,#fafafa,#c3c7ca)] text-[#7a7f83]",
          )}
        >
          <span>{gold ? "GOLD" : "SILVER"}</span>
        </div>
      ) : (
        <div
          className={cn(
            "h-16 w-16 rounded-full shadow-[inset_0_0_0_2px]",
            gold
              ? "bg-[radial-gradient(circle_at_35%_30%,#ffe9a0,#e2ae2c_55%,#a8730c)] shadow-[#f9dd85]"
              : "bg-[radial-gradient(circle_at_35%_30%,#fff,#c3c7ca_55%,#868b8f)] shadow-[#f2f4f5]",
          )}
        />
      )}
    </div>
  );
}
