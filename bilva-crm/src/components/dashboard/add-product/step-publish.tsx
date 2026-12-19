"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  FileText,
  Images,
  Info,
  Loader2,
  Plus,
  ShieldCheck,
} from "lucide-react";
import {
  documentSlotsForProduct,
  formatInr,
  type DocStatus,
  type ProductDocument,
  type ProductPhoto,
  type ProductReadiness,
  type PricingBreakdown,
  type WizardProduct,
} from "@/components/dashboard/add-product/types";
import { Input } from "@/components/ui/input";
import { MediaPickerDialog } from "@/components/dashboard/media/image-field";
import { MEDIA_ACCEPT, uploadMedia } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

export type PublishForm = {
  photos: ProductPhoto[];
  documents: ProductDocument[];
  hallmarkRef: string;
  showCertificateOnPage: boolean;
  publishTo: string;
  visibleInSearch: boolean;
};

export function publishFromProduct(p?: WizardProduct | null): PublishForm {
  return {
    photos: p?.photos?.length
      ? p.photos.map((ph, i) => ({ ...ph, sortOrder: ph.sortOrder ?? i }))
      : [],
    documents: p?.documents?.length ? [...p.documents] : [],
    hallmarkRef: p?.hallmarkRef || "",
    showCertificateOnPage: p?.showCertificateOnPage ?? true,
    publishTo: p?.publishTo || p?.productType || "Gold coins",
    visibleInSearch: p?.visibleInSearch ?? true,
  };
}

const MAX_PHOTOS = 8;

export function StepPublish({
  form,
  onChange,
  product,
  breakdown,
  readiness,
}: {
  form: PublishForm;
  onChange: (patch: Partial<PublishForm>) => void;
  product: WizardProduct;
  breakdown: PricingBreakdown | null;
  readiness?: ProductReadiness | null;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Uploads finish one at a time; keep the latest list so each one appends rather than overwrites.
  const photosRef = useRef(form.photos);
  photosRef.current = form.photos;

  function appendPhoto(url: string) {
    const current = photosRef.current;
    if (current.length >= MAX_PHOTOS || current.some((ph) => ph.url === url)) return;
    const photos = [...current, { url, isCover: current.length === 0, sortOrder: current.length }];
    photosRef.current = photos;
    onChange({ photos });
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_PHOTOS - photosRef.current.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > list.length) toast.error(`Up to ${MAX_PHOTOS} photos per product`);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const item = await uploadMedia(file, { folder: "products", alt: product.name });
        appendPhoto(item.url);
      } catch (err) {
        toast.error(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  function setCover(index: number) {
    onChange({
      photos: form.photos.map((p, i) => ({ ...p, isCover: i === index, sortOrder: i })),
    });
  }

  function removePhoto(index: number) {
    const next = form.photos
      .filter((_, i) => i !== index)
      .map((p, i) => ({
        ...p,
        sortOrder: i,
        isCover: false,
      }));
    if (next[0]) next[0].isCover = true;
    onChange({ photos: next });
  }

  async function addDocument(file?: File, name?: string) {
    if (!file) return;
    setUploading((v) => v + 1);
    try {
      const item = await uploadMedia(file, { folder: "certificates", alt: product.name });
      const label = name || file.name;
      const rest = name
        ? form.documents.filter((doc) => doc.name.toLowerCase() !== label.toLowerCase())
        : form.documents;
      onChange({
        documents: [
          ...rest,
          { name: label, url: item.url, status: "Pending" as DocStatus },
        ],
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Certificate upload failed");
    } finally {
      setUploading((v) => v - 1);
    }
  }

  const mrp = breakdown?.mrp ?? product.pricing?.mrp ?? null;
  const selling = breakdown?.sellingPrice ?? product.pricing?.sellingPrice ?? product.price;
  const specs = [product.purity, product.metalWeightG != null ? `${product.metalWeightG} g` : null]
    .filter(Boolean)
    .join(" · ");

  const checks = readiness ?? {
    basics: true,
    details: Number(product.metalWeightG) > 0,
    pricing: Number(product.price) > 0 || !!breakdown,
    photos: form.photos.length > 0,
    certificatesWarning:
      form.documents.every((d) => d.status === "Pending") || form.documents.length === 0,
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_430px]">
      <div className="space-y-5">
        <section className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <h2 className="text-[22px] font-bold">Product photography</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {form.photos.map((photo, i) => (
              <div
                key={`${photo.url}-${i}`}
                className="relative aspect-[176/208] overflow-hidden rounded-lg bg-[#123b22]"
              >
                <img src={photo.url} alt="" className="h-full w-full object-cover" />
                {photo.isCover ? (
                  <span className="absolute left-0 top-0 rounded-br-xl bg-[#14672f] px-3 py-1 text-[12px] font-semibold text-white">
                    Cover image
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCover(i)}
                    className="absolute left-1 top-1 rounded bg-black/50 px-2 py-0.5 text-[11px] text-white"
                  >
                    Set cover
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  className="absolute right-1 top-1 rounded bg-black/50 px-2 py-0.5 text-[11px] text-white"
                >
                  Remove
                </button>
              </div>
            ))}
            {form.photos.length < MAX_PHOTOS ? (
              <div className="flex aspect-[176/208] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#a9b5ae] bg-[#f7faf6] px-2 text-center">
                <input
                  ref={fileInput}
                  type="file"
                  accept={MEDIA_ACCEPT}
                  multiple
                  className="hidden"
                  onChange={(e) => void onFiles(e.target.files)}
                />
                <button
                  type="button"
                  disabled={uploading > 0}
                  onClick={() => fileInput.current?.click()}
                  className="flex flex-col items-center rounded-md px-2 py-1 hover:bg-white disabled:opacity-60"
                >
                  {uploading > 0 ? (
                    <Loader2 className="mb-1 h-7 w-7 animate-spin text-[#0f5a22]" />
                  ) : (
                    <Plus className="mb-1 h-7 w-7 text-[#0f5a22]" />
                  )}
                  <b className="text-[14px] font-medium">
                    {uploading > 0 ? `Uploading ${uploading}…` : "Upload photos"}
                  </b>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex items-center gap-1 text-[12px] font-semibold text-[#0f5a22] underline-offset-2 hover:underline"
                >
                  <Images className="h-3.5 w-3.5" />
                  From media library
                </button>
                <small className="block text-[11px] text-[#4a564f]">
                  JPEG, PNG, WebP · up to 10 MB · {form.photos.length}/{MAX_PHOTOS}
                </small>
              </div>
            ) : null}
            <MediaPickerDialog
              open={pickerOpen}
              onOpenChange={setPickerOpen}
              folder="products"
              onPick={(item) => appendPhoto(item.url)}
            />
          </div>
        </section>

        <section className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <h2 className="text-[22px] font-bold">Certificates & documents</h2>
          <p className="mt-1 text-[13px] text-[#4a564f]">
            These are the documents this product type shows on its page. Upload a file to replace the sample card.
          </p>
          <div className="mt-3 grid gap-2">
            {documentSlotsForProduct(product).map((slot) => {
              const uploaded = form.documents.find(
                (doc) => doc.name.toLowerCase() === slot.toLowerCase(),
              );
              return (
                <div
                  key={slot}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dfe5e1] px-4 py-3"
                >
                  <div>
                    <div className="text-[15px] font-medium">{slot}</div>
                    <div className="text-[12px] text-[#4a564f]">
                      {uploaded ? uploaded.status : "Not uploaded"}
                    </div>
                  </div>
                  <label className="cursor-pointer text-[13px] font-semibold text-[#0f5a22] underline-offset-2 hover:underline">
                    {uploaded ? "Replace" : "Upload"}
                    <input
                      className="sr-only"
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      disabled={uploading > 0}
                      onChange={(e) => {
                        void addDocument(e.target.files?.[0], slot);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              );
            })}
          </div>
          <div className="mt-3 overflow-hidden rounded-lg border border-[#dfe5e1]">
            {form.documents.length === 0 ? (
              <p className="px-4 py-6 text-center text-[14px] text-[#4a564f]">No documents yet.</p>
            ) : (
              form.documents.map((doc, i) => (
                <div
                  key={`${doc.name}-${i}`}
                  className="flex flex-wrap items-center gap-3 border-t border-[#dfe5e1] px-4 py-3 first:border-t-0"
                >
                  <FileText className="h-8 w-7 text-[#0f5a22]" />
                  <div className="min-w-0 flex-1 text-[15px]">{doc.name}</div>
                  <select
                    value={doc.status}
                    onChange={(e) => {
                      const documents = form.documents.map((d, idx) =>
                        idx === i ? { ...d, status: e.target.value as DocStatus } : d,
                      );
                      onChange({ documents });
                    }}
                    className="rounded-md border border-[#cfd6d2] bg-[#dff2d9] px-2 py-1 text-[13px] text-[#14472a]"
                  >
                    {(["Pending", "Verified", "Ready"] as DocStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="text-[13px] text-[#d92d20]"
                    onClick={() =>
                      onChange({ documents: form.documents.filter((_, idx) => idx !== i) })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
          <label className="mt-4 block">
            Upload certificate
            <input
              className="block mt-2"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              disabled={uploading > 0}
              onChange={(e) => void addDocument(e.target.files?.[0])}
            />
          </label>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
            <div>
              <label className="mb-1 block text-[14px] font-medium">
                Hallmark / assay reference
              </label>
              <Input
                value={form.hallmarkRef}
                onChange={(e) => onChange({ hallmarkRef: e.target.value })}
                className="h-10"
              />
            </div>
            <div className="hidden w-px self-stretch bg-[#d3d9d5] sm:block" />
            <div>
              <label className="mb-1 block text-[14px] font-medium">
                Show certificate on product page
              </label>
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.showCertificateOnPage}
                  onClick={() => onChange({ showCertificateOnPage: !form.showCertificateOnPage })}
                  className={cn(
                    "relative h-8 w-14 rounded-full",
                    form.showCertificateOnPage ? "bg-[#14472a]" : "bg-[#b5bdb8]",
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-1 h-6 w-6 rounded-full bg-white transition-transform",
                      form.showCertificateOnPage ? "left-7" : "left-1",
                    )}
                  />
                </button>
                <span>{form.showCertificateOnPage ? "ON" : "OFF"}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <h2 className="text-[22px] font-bold">Storefront settings</h2>
          <div className="mt-3 flex flex-wrap items-center gap-5">
            <div className="flex items-center gap-3">
              <span className="text-[16px] font-medium">Publish to</span>
              <Input
                value={form.publishTo}
                onChange={(e) => onChange({ publishTo: e.target.value })}
                className="h-9 w-[220px]"
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[16px] font-medium">Visible in search</span>
              <button
                type="button"
                role="switch"
                aria-checked={form.visibleInSearch}
                onClick={() => onChange({ visibleInSearch: !form.visibleInSearch })}
                className={cn(
                  "relative h-8 w-14 rounded-full",
                  form.visibleInSearch ? "bg-[#14472a]" : "bg-[#b5bdb8]",
                )}
              >
                <span
                  className={cn(
                    "absolute top-1 h-6 w-6 rounded-full bg-white transition-transform",
                    form.visibleInSearch ? "left-7" : "left-1",
                  )}
                />
              </button>
              <span>{form.visibleInSearch ? "ON" : "OFF"}</span>
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-4">
        <aside className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <div className="flex gap-4">
            <div className="h-[150px] w-[130px] shrink-0 overflow-hidden rounded-md bg-[#123b22]">
              {form.photos[0] ? (
                <img
                  src={form.photos.find((p) => p.isCover)?.url || form.photos[0].url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>
            <div>
              <div className="text-[20px] font-bold leading-tight">{product.name}</div>
              <div className="mt-1 text-[15px] text-[#3c4640]">{specs || product.detailLine}</div>
              {mrp != null && selling < mrp ? (
                <div className="mt-3 text-[18px] text-[#6b756f] line-through">{formatInr(mrp)}</div>
              ) : null}
              <div className="text-[26px] font-bold text-[#0f6b2f]">
                {selling ? formatInr(selling) : "—"}
              </div>
              {form.showCertificateOnPage ? (
                <div className="mt-2 flex items-center gap-2 text-[14px] text-[#3c4640]">
                  <ShieldCheck className="h-5 w-5" />
                  Certified authenticity
                </div>
              ) : null}
            </div>
          </div>
        </aside>

        <aside className="rounded-xl border border-[#e1e6e3] bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-[20px] font-bold">Ready to publish?</h2>
          <ul className="space-y-3 text-[15px]">
            <ReadyRow ok={checks.basics}>Basic details complete</ReadyRow>
            <ReadyRow ok={checks.details}>Metal specifications complete</ReadyRow>
            <ReadyRow ok={checks.pricing}>Pricing and sale dates set</ReadyRow>
            <ReadyRow ok={checks.photos}>
              {form.photos.length} product photo{form.photos.length === 1 ? "" : "s"} added
            </ReadyRow>
          </ul>
          {checks.certificatesWarning ? (
            <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#f3dfb4] bg-[#fdf0d4] px-4 py-3 text-[15px] font-semibold text-[#a05a00]">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              Confirm certificates before publishing
            </div>
          ) : null}
          <div className="mt-4 flex items-center gap-2 text-[14px] text-[#3c4640]">
            <Info className="h-5 w-5" />A product can be saved as a draft at any time.
          </div>
        </aside>
      </div>
    </div>
  );
}

function ReadyRow({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("flex items-center gap-3", !ok && "text-[#6b756f]")}>
      <span
        className={cn(
          "grid h-7 w-7 place-items-center rounded-full",
          ok ? "bg-[#1f8a3a] text-white" : "bg-[#e1e5e2] text-[#8a918b]",
        )}
      >
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
      {children}
    </li>
  );
}
