"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, FileText } from "lucide-react";
import { WizardStepper } from "@/components/dashboard/add-product/wizard-stepper";
import {
  StepBasics,
  basicsFromProduct,
  type BasicsForm,
} from "@/components/dashboard/add-product/step-basics";
import {
  StepDetails,
  detailsFromProduct,
  type DetailsForm,
} from "@/components/dashboard/add-product/step-details";
import {
  StepPricing,
  pricingFromProduct,
  type PricingForm,
} from "@/components/dashboard/add-product/step-pricing";
import {
  StepPublish,
  publishFromProduct,
  type PublishForm,
} from "@/components/dashboard/add-product/step-publish";
import type {
  PricingBreakdown,
  WizardMetal,
  WizardProduct,
} from "@/components/dashboard/add-product/types";
import {
  createProductDraft,
  getProductDraft,
  listMetalRates,
  patchProductBasics,
  patchProductDetails,
  patchProductMedia,
  patchProductPricing,
  publishProductDraft,
} from "@/lib/crm-api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AddProductWizard({
  productId,
  initialStep = 1,
}: {
  productId?: string;
  initialStep?: number;
}) {
  const router = useRouter();
  const [step, setStep] = useState(initialStep);
  const [maxReached, setMaxReached] = useState(initialStep);
  const [product, setProduct] = useState<WizardProduct | null>(null);
  const [loading, setLoading] = useState(!!productId);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [rates, setRates] = useState<Array<{ metal: string; purity: string; ratePerGram: number }>>(
    [],
  );

  const [basics, setBasics] = useState<BasicsForm>(basicsFromProduct(null));
  const [details, setDetails] = useState<DetailsForm>(detailsFromProduct(null));
  const [pricing, setPricing] = useState<PricingForm>(pricingFromProduct(null));
  const [publish, setPublish] = useState<PublishForm>(publishFromProduct(null));
  const [breakdown, setBreakdown] = useState<PricingBreakdown | null>(null);
  const [basicsErrors, setBasicsErrors] = useState<Partial<Record<keyof BasicsForm, string>>>({});
  const [detailsErrors, setDetailsErrors] = useState<Partial<Record<keyof DetailsForm, string>>>(
    {},
  );

  const applyProduct = useCallback((p: WizardProduct) => {
    setProduct(p);
    setBasics(basicsFromProduct(p));
    setDetails(detailsFromProduct(p, (p.metal as WizardMetal) || "Gold"));
    setPricing(pricingFromProduct(p));
    setPublish(publishFromProduct(p));
    if (p.pricing) setBreakdown(p.pricing);
    const reached = Math.max(1, p.wizardStep || 1);
    setMaxReached((m) => Math.max(m, reached));
    setSavedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    void listMetalRates()
      .then((res) => {
        setRates(res.items);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    getProductDraft(productId)
      .then((p) => {
        applyProduct(p);
        setStep(Math.min(Math.max(initialStep, 1), 4));
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : "Failed to load draft");
        router.replace("/products/new");
      })
      .finally(() => setLoading(false));
  }, [productId, initialStep, applyProduct, router]);

  useEffect(() => {
    if (step !== 3) return;
    const rate = rates.find((r) => r.metal === basics.metal && r.purity === details.purity);
    setPricing((prev) => ({ ...prev, metalRatePerGram: rate ? String(rate.ratePerGram) : "" }));
  }, [rates, basics.metal, details.purity, step, product]);

  const subtitle = useMemo(() => {
    if (!basics.name && !basics.sku) return "New draft";
    return `${basics.name || "Untitled"} · ${basics.sku || "—"}`;
  }, [basics.name, basics.sku]);

  function validateBasics() {
    const errors: Partial<Record<keyof BasicsForm, string>> = {};
    if (basics.name.trim().length < 3)
      errors.name = "Enter a product name (at least 3 characters).";
    if (
      !/^[A-Z0-9][A-Z0-9._-]{0,39}$/i.test(basics.sku.trim()) ||
      /^(sample|static|mock|heritage|demo)-/i.test(basics.sku.trim())
    )
      errors.sku = "Use a valid SKU of up to 40 characters.";
    if (!basics.productType) {
      toast.error("Choose a category.");
      return false;
    }
    if (!basics.shortDescription.trim()) errors.shortDescription = "Add a short description.";
    setBasicsErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function validateDetails() {
    const errors: Partial<Record<keyof DetailsForm, string>> = {};
    if (!(Number(details.metalWeightG) > 0)) errors.metalWeightG = "Enter net metal weight.";
    if (details.stock === "" || Number(details.stock) < 0)
      errors.stock = "Enter available quantity.";
    if (!(Number(details.packWeight) > 0)) errors.packWeight = "Enter packed weight.";
    setDetailsErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function saveBasics(advance: boolean) {
    if (!validateBasics()) return;
    setSaving(true);
    try {
      const body = {
        metal: basics.metal,
        name: basics.name.trim(),
        sku: basics.sku.trim(),
        productType: basics.productType,
        collection: basics.collection,
        shortDescription: basics.shortDescription.trim(),
        tags: basics.tags,
        featuredOnStorefront: basics.featuredOnStorefront,
      };
      const saved = product?.id
        ? await patchProductBasics(product.id, body)
        : await createProductDraft(body);
      applyProduct(saved);
      toast.success("Draft saved");
      if (advance) {
        setStep(2);
        setMaxReached((m) => Math.max(m, 2));
        router.replace(`/products/wizard/${encodeURIComponent(saved.id)}?step=2`);
      } else if (!productId) {
        router.replace(`/products/wizard/${encodeURIComponent(saved.id)}?step=1`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveDetails(advance: boolean) {
    if (!product?.id) return;
    if (!validateDetails()) return;
    setSaving(true);
    try {
      const saved = await patchProductDetails(product.id, {
        purity: details.purity,
        metalWeightG: Number(details.metalWeightG),
        finish: details.finish,
        design: details.design,
        shape: details.shape,
        hsn: details.hsn,
        hallmarkRef: details.hallmarkRef,
        stock: Number(details.stock),
        lowStockAt: details.lowStockAt === "" ? 10 : Number(details.lowStockAt),
        inStock: details.inStock,
        packWeight: Number(details.packWeight),
        packLengthCm: Number(details.packLengthCm) || 0,
        packWidthCm: Number(details.packWidthCm) || 0,
        packHeightCm: Number(details.packHeightCm) || 0,
      });
      applyProduct(saved);
      toast.success("Draft saved");
      if (advance) {
        setStep(3);
        setMaxReached((m) => Math.max(m, 3));
        router.replace(`/products/wizard/${encodeURIComponent(saved.id)}?step=3`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function savePricing(advance: boolean) {
    if (!product?.id) return;
    setSaving(true);
    try {
      if (!Number(pricing.metalRatePerGram)) throw Error("No current rate for this purity");
      const saved = await patchProductPricing(product.id, {
        metalRatePerGram: Number(pricing.metalRatePerGram),
        convenienceFee: Number(pricing.convenienceFee) || 0,
        packagingFee: Number(pricing.packagingFee) || 0,
        insuranceCost: Number(pricing.insuranceCost) || 0,
        insuranceCoveredByBilva: pricing.insuranceCoveredByBilva,
        shippingFee: Number(pricing.shippingFee) || 0,
        saleEnabled: pricing.saleEnabled,
        discountPercent: pricing.saleEnabled ? Number(pricing.discountPercent) || 0 : 0,
        saleStarts: pricing.saleStarts ? new Date(pricing.saleStarts).toISOString() : null,
        saleEnds: pricing.saleEnds ? new Date(pricing.saleEnds).toISOString() : null,
        saleMode: pricing.saleMode,
      });
      applyProduct(saved);
      toast.success("Draft saved");
      if (advance) {
        setStep(4);
        setMaxReached((m) => Math.max(m, 4));
        router.replace(`/products/wizard/${encodeURIComponent(saved.id)}?step=4`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveMedia(publishNow: boolean) {
    if (!product?.id) return;
    if (publishNow && publish.photos.length === 0) {
      toast.error("Add at least one product photo before publishing");
      return;
    }
    setSaving(true);
    try {
      let saved = await patchProductMedia(product.id, {
        photos: publish.photos,
        documents: publish.documents,
        hallmarkRef: publish.hallmarkRef,
        showCertificateOnPage: publish.showCertificateOnPage,
        publishTo: publish.publishTo,
        visibleInSearch: publish.visibleInSearch,
      });
      if (publishNow) {
        saved = await publishProductDraft(product.id);
        toast.success("Product published");
        router.push("/products");
        return;
      }
      applyProduct(saved);
      toast.success("Draft saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function onPrimary() {
    if (step === 1) return saveBasics(true);
    if (step === 2) return saveDetails(true);
    if (step === 3) return savePricing(true);
    return saveMedia(true);
  }

  async function onSaveDraft() {
    if (step === 1) return saveBasics(false);
    if (step === 2) return saveDetails(false);
    if (step === 3) return savePricing(false);
    return saveMedia(false);
  }

  function goBack() {
    if (step <= 1) {
      router.push("/products");
      return;
    }
    const next = step - 1;
    setStep(next);
    if (product?.id) {
      router.replace(`/products/wizard/${encodeURIComponent(product.id)}?step=${next}`);
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-[15px] text-[#3d4642]">Loading draft…</div>;
  }

  return (
    <div className="px-4 pb-28 pt-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[14px] text-[#2c3a33]">
            <Link href="/products" className="font-medium text-[#0f5a22]">
              Products
            </Link>
            <span>/</span>
            <span>Add product</span>
          </div>
          <div className="mt-2 flex items-start gap-3">
            {step > 1 ? (
              <button type="button" onClick={goBack} className="mt-1 text-[#1b2320]">
                <ArrowLeft className="h-7 w-7" />
              </button>
            ) : null}
            <div>
              <h1 className="text-[30px] font-extrabold tracking-tight text-[#0b261a] sm:text-[34px]">
                Add gold or silver product
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[16px] text-[#3c4640]">
                <span>{subtitle}</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-medium",
                    savedAt ? "bg-[#dff1da] text-[#0f5a22]" : "bg-[#fbeccb] text-[#9a5d05]",
                  )}
                >
                  {savedAt ? <Check className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                  {savedAt ? "Draft saved" : "Unsaved draft"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <WizardStepper
        step={step}
        maxReached={maxReached}
        onStepClick={(n) => {
          if (!product?.id && n > 1) return;
          setStep(n);
          if (product?.id) {
            router.replace(`/products/wizard/${encodeURIComponent(product.id)}?step=${n}`);
          }
        }}
      />

      {step === 1 ? (
        <StepBasics
          form={basics}
          onChange={(patch) => setBasics((f) => ({ ...f, ...patch }))}
          tagInput={tagInput}
          setTagInput={setTagInput}
          errors={basicsErrors}
          skuLocked={!!product?.id}
        />
      ) : null}
      {step === 2 ? (
        <StepDetails
          metal={basics.metal}
          productName={basics.name}
          sku={basics.sku}
          form={details}
          onChange={(patch) => setDetails((f) => ({ ...f, ...patch }))}
          errors={detailsErrors}
        />
      ) : null}
      {step === 3 ? (
        <StepPricing
          metalLabel={`${details.purity || ""} ${basics.metal}`.trim()}
          metalWeightG={Number(details.metalWeightG) || Number(product?.metalWeightG) || 0}
          form={pricing}
          onChange={(patch) => setPricing((f) => ({ ...f, ...patch }))}
          breakdown={breakdown}
          setBreakdown={setBreakdown}
        />
      ) : null}
      {step === 4 && product ? (
        <StepPublish
          form={publish}
          onChange={(patch) => setPublish((f) => ({ ...f, ...patch }))}
          product={product}
          breakdown={breakdown}
          readiness={product.readiness}
        />
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e1e6e3] bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
          <div className="text-[14px] font-medium text-[#3c4640]">
            © 2026 Bilva · Admin workspace
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {step === 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/products")}
                className="h-11 rounded-[6px] border-[#b9c1bc] px-5 font-semibold"
              >
                Cancel
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={goBack}
                className="h-11 rounded-[6px] border-[#b9c1bc] px-5 font-semibold"
              >
                Back
              </Button>
            )}
            <Button
              type="button"
              disabled={saving}
              onClick={() => void onSaveDraft()}
              className="h-11 rounded-[6px] bg-[#e3edde] px-5 font-semibold text-[#1d3a27] hover:bg-[#d7e6cf]"
            >
              Save draft
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void onPrimary()}
              className="h-11 gap-2 rounded-[6px] bg-[#0b4a22] px-5 font-semibold text-white hover:bg-[#083a1a]"
            >
              {step === 1
                ? "Continue to product details"
                : step === 2
                  ? "Continue to pricing"
                  : step === 3
                    ? "Continue to photos & publish"
                    : "Publish product"}
              {step < 4 ? <ArrowRight className="h-5 w-5" /> : null}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
