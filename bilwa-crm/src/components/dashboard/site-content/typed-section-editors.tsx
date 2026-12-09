"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  asRecord,
  asString,
  Field,
  FieldLabel,
  fieldInputClass,
} from "@/components/dashboard/site-content/fields";
import { ImageField } from "@/components/dashboard/media/image-field";
import { getProduct, listProducts } from "@/lib/crm-api";
import { cn } from "@/lib/utils";

type EditorProps = {
  payload: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
};

function asObjectArray(v: unknown): Record<string, unknown>[] {
  if (!Array.isArray(v)) return [];
  return v.map((item) => asRecord(item));
}

function TextArea({
  value,
  onChange,
  rows = 3,
}: {
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <textarea
      rows={rows}
      className="min-h-[72px] w-full rounded-md border border-[#d5dbd4] bg-white px-3 py-2 text-[14px] font-semibold text-[#1b2320] outline-none focus:border-[#0f5a22]/40 focus:ring-2 focus:ring-[#0f5a22]/15"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function ScalarGrid({
  payload,
  onChange,
  keys,
  imageKeys = [],
  folder = "site",
}: {
  payload: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  keys: readonly string[];
  imageKeys?: readonly string[];
  folder?: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {keys.map((key) => {
        const isImage = imageKeys.includes(key);
        const wide =
          isImage ||
          key === "body" ||
          key === "subtitle" ||
          key === "lede" ||
          key === "headline" ||
          key === "title";
        return (
          <Field key={key} label={key} className={wide ? "sm:col-span-2" : undefined}>
            {isImage ? (
              <ImageField
                folder={folder}
                value={asString(payload[key])}
                onChange={(url) => onChange({ ...payload, [key]: url })}
                onAltSuggested={(alt) => {
                  const altKey =
                    key === "heroImageSrc"
                      ? "heroImageAlt"
                      : key === "imageSrc"
                        ? "imageAlt"
                        : null;
                  if (altKey && !asString(payload[altKey])) {
                    onChange({ ...payload, [altKey]: alt });
                  }
                }}
              />
            ) : key === "body" || key === "subtitle" || key === "lede" ? (
              <TextArea
                value={asString(payload[key])}
                onChange={(v) => onChange({ ...payload, [key]: v })}
              />
            ) : (
              <Input
                className={fieldInputClass}
                value={asString(payload[key])}
                onChange={(e) => onChange({ ...payload, [key]: e.target.value })}
              />
            )}
          </Field>
        );
      })}
    </div>
  );
}

function ArrayCardEditor({
  title,
  items,
  onChange,
  blank,
  renderFields,
}: {
  title: string;
  items: Record<string, unknown>[];
  onChange: (items: Record<string, unknown>[]) => void;
  blank: () => Record<string, unknown>;
  renderFields: (
    item: Record<string, unknown>,
    update: (patch: Record<string, unknown>) => void,
  ) => ReactNode;
}) {
  return (
    <div className="space-y-3">
      <FieldLabel>{title}</FieldLabel>
      {items.map((item, i) => (
        <details
          key={i}
          className="overflow-hidden rounded-xl border border-[#dce3d8] bg-white"
          open={i === 0}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-[#f7f8f5] px-3.5 py-3 text-[14px] font-extrabold text-[#1d3a27] [&::-webkit-details-marker]:hidden">
            <span>
              {asString(item["title"] || item["label"] || item["id"] || item["num"], `Item ${i + 1}`)}
            </span>
            <span className="flex gap-1">
              <Button
                type="button"
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={(e) => {
                  e.preventDefault();
                  if (i === 0) return;
                  const next = [...items];
                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                  onChange(next);
                }}
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={(e) => {
                  e.preventDefault();
                  if (i >= items.length - 1) return;
                  const next = [...items];
                  [next[i + 1], next[i]] = [next[i], next[i + 1]];
                  onChange(next);
                }}
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </span>
          </summary>
          <div className="space-y-3 p-3.5">
            {renderFields(item, (patch) => {
              const next = items.map((row, j) => (j === i ? { ...row, ...patch } : row));
              onChange(next);
            })}
            <Button
              type="button"
              variant="outline"
              className="h-9 gap-1.5 text-[13px] font-bold text-[#8a3b2a]"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>
        </details>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-10 gap-1.5 text-[14px] font-bold"
        onClick={() => onChange([...items, blank()])}
      >
        <Plus className="h-4 w-4" />
        Add {title.replace(/s$/i, "")}
      </Button>
    </div>
  );
}

export function MetalRatesEditor({ payload, onChange }: EditorProps) {
  return (
    <ScalarGrid
      payload={payload}
      onChange={onChange}
      keys={[
        "eyebrow",
        "title",
        "disclaimer",
        "goldLabel",
        "goldRate",
        "silverLabel",
        "silverRate",
        "ctaLabel",
        "ctaHref",
      ]}
    />
  );
}

export function CollectionTilesEditor({ payload, onChange }: EditorProps) {
  const tiles = asObjectArray(payload["tiles"]);
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={["eyebrow", "title", "subtitle", "viewAllLabel", "viewAllHref"]}
      />
      <ArrayCardEditor
        title="Tiles"
        items={tiles}
        onChange={(next) => onChange({ ...payload, tiles: next })}
        blank={() => ({
          id: `tile-${tiles.length + 1}`,
          title: "",
          href: "",
          image: "",
          alt: "",
          desktopCol: "",
          desktopRow: "",
          titleSize: "text-[20px] sm:text-[24px] lg:text-[26px]",
        })}
        renderFields={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["id", "title", "href", "alt", "desktopCol", "desktopRow", "titleSize"] as const).map(
              (key) => (
                <Field key={key} label={key} className={key === "title" || key === "href" ? "sm:col-span-2" : undefined}>
                  <Input
                    className={fieldInputClass}
                    value={asString(item[key])}
                    onChange={(e) => update({ [key]: e.target.value })}
                  />
                </Field>
              ),
            )}
            <Field label="image" className="sm:col-span-2">
              <ImageField
                folder="collections"
                value={asString(item["image"])}
                onChange={(url) => update({ image: url })}
                onAltSuggested={(alt) => {
                  if (!asString(item["alt"])) update({ alt });
                }}
              />
            </Field>
          </div>
        )}
      />
    </div>
  );
}

export function LegacyStoryEditor({ payload, onChange }: EditorProps) {
  const stats = asObjectArray(payload["stats"]);
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={["eyebrow", "headline", "body", "imageSrc", "imageAlt", "caption", "ctaLabel", "ctaHref"]}
        imageKeys={["imageSrc"]}
        folder="legacy"
      />
      <ArrayCardEditor
        title="Stats"
        items={stats}
        onChange={(next) => onChange({ ...payload, stats: next })}
        blank={() => ({ label: "", value: "" })}
        renderFields={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="value">
              <Input
                className={fieldInputClass}
                value={asString(item["value"])}
                onChange={(e) => update({ value: e.target.value })}
              />
            </Field>
            <Field label="label">
              <Input
                className={fieldInputClass}
                value={asString(item["label"])}
                onChange={(e) => update({ label: e.target.value })}
              />
            </Field>
          </div>
        )}
      />
    </div>
  );
}

export function SmallDenominationsEditor({ payload, onChange }: EditorProps) {
  return (
    <ScalarGrid
      payload={payload}
      onChange={onChange}
      keys={[
        "eyebrow",
        "title",
        "subtitle",
        "imageSrc",
        "backdropSrc",
        "silverImageSrc",
        "silverBackdropSrc",
        "ctaLabel",
        "ctaHref",
      ]}
      imageKeys={["imageSrc", "backdropSrc", "silverImageSrc", "silverBackdropSrc"]}
      folder="site"
    />
  );
}

export function OccasionTabsEditor({ payload, onChange }: EditorProps) {
  const occasions = asObjectArray(payload["occasions"]);
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={["eyebrow", "title", "exploreLabel", "exploreHref"]}
      />
      <ArrayCardEditor
        title="Occasions"
        items={occasions}
        onChange={(next) => onChange({ ...payload, occasions: next })}
        blank={() => ({
          id: `occasion-${occasions.length + 1}`,
          label: "",
          imageSrc: "",
          imageAlt: "",
          description: "",
          ctaHref: "",
          ctaLabel: "",
        })}
        renderFields={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["id", "label", "ctaLabel", "ctaHref", "imageAlt"] as const).map((key) => (
              <Field key={key} label={key}>
                <Input
                  className={fieldInputClass}
                  value={asString(item[key])}
                  onChange={(e) => update({ [key]: e.target.value })}
                />
              </Field>
            ))}
            <Field label="description" className="sm:col-span-2">
              <TextArea
                value={asString(item["description"])}
                onChange={(v) => update({ description: v })}
              />
            </Field>
            <Field label="imageSrc" className="sm:col-span-2">
              <ImageField
                folder="gifting"
                value={asString(item["imageSrc"])}
                onChange={(url) => update({ imageSrc: url })}
                onAltSuggested={(alt) => {
                  if (!asString(item["imageAlt"])) update({ imageAlt: alt });
                }}
              />
            </Field>
          </div>
        )}
      />
    </div>
  );
}

export function HowItWorksEditor({ payload, onChange }: EditorProps) {
  const steps = asObjectArray(payload["steps"]);
  const trustPoints = asObjectArray(payload["trustPoints"]);
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={["eyebrow", "title", "imageSrc", "ctaLabel", "ctaHref"]}
        imageKeys={["imageSrc"]}
        folder="how-it-works"
      />
      <ArrayCardEditor
        title="Steps"
        items={steps}
        onChange={(next) => onChange({ ...payload, steps: next })}
        blank={() => ({
          id: String(steps.length + 1).padStart(2, "0"),
          num: String(steps.length + 1).padStart(2, "0"),
          title: "",
          description: "",
        })}
        renderFields={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["id", "num", "title"] as const).map((key) => (
              <Field key={key} label={key} className={key === "title" ? "sm:col-span-2" : undefined}>
                <Input
                  className={fieldInputClass}
                  value={asString(item[key])}
                  onChange={(e) => update({ [key]: e.target.value })}
                />
              </Field>
            ))}
            <Field label="description" className="sm:col-span-2">
              <TextArea
                value={asString(item["description"])}
                onChange={(v) => update({ description: v })}
              />
            </Field>
          </div>
        )}
      />
      <ArrayCardEditor
        title="Trust points"
        items={trustPoints}
        onChange={(next) => onChange({ ...payload, trustPoints: next })}
        blank={() => ({ lines: ["", ""] })}
        renderFields={(item, update) => {
          const lines = Array.isArray(item["lines"])
            ? (item["lines"] as unknown[]).map(String)
            : ["", ""];
          return (
            <div className="space-y-2">
              {lines.map((line, i) => (
                <Input
                  key={i}
                  className={fieldInputClass}
                  placeholder={`Line ${i + 1}`}
                  value={line}
                  onChange={(e) => {
                    const next = [...lines];
                    next[i] = e.target.value;
                    update({ lines: next });
                  }}
                />
              ))}
              <Button
                type="button"
                variant="outline"
                className="h-8 text-[12px] font-bold"
                onClick={() => update({ lines: [...lines, ""] })}
              >
                Add line
              </Button>
            </div>
          );
        }}
      />
    </div>
  );
}

export function ConfidenceEditor({ payload, onChange }: EditorProps) {
  const details = asObjectArray(payload["details"]);
  const reviews = asObjectArray(payload["reviews"]);
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={["eyebrow", "title", "lede", "imageSrc", "imageAlt", "imageTag"]}
        imageKeys={["imageSrc"]}
        folder="confidence"
      />
      <ArrayCardEditor
        title="Details"
        items={details}
        onChange={(next) => onChange({ ...payload, details: next })}
        blank={() => ({
          id: `detail-${details.length + 1}`,
          num: String(details.length + 1).padStart(2, "0"),
          title: "",
          body: "",
        })}
        renderFields={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["id", "num", "title"] as const).map((key) => (
              <Field key={key} label={key} className={key === "title" ? "sm:col-span-2" : undefined}>
                <Input
                  className={fieldInputClass}
                  value={asString(item[key])}
                  onChange={(e) => update({ [key]: e.target.value })}
                />
              </Field>
            ))}
            <Field label="body" className="sm:col-span-2">
              <TextArea value={asString(item["body"])} onChange={(v) => update({ body: v })} />
            </Field>
          </div>
        )}
      />
      <ArrayCardEditor
        title="Reviews"
        items={reviews}
        onChange={(next) => onChange({ ...payload, reviews: next })}
        blank={() => ({ quote: "", who: "" })}
        renderFields={(item, update) => (
          <div className="space-y-3">
            <Field label="quote">
              <TextArea value={asString(item["quote"])} onChange={(v) => update({ quote: v })} rows={4} />
            </Field>
            <Field label="who">
              <Input
                className={fieldInputClass}
                value={asString(item["who"])}
                onChange={(e) => update({ who: e.target.value })}
              />
            </Field>
          </div>
        )}
      />
    </div>
  );
}

export function ListPageChromeEditor({ payload, onChange }: EditorProps) {
  return (
    <ScalarGrid
      payload={payload}
      onChange={onChange}
      keys={["eyebrow", "title", "subtitle", "heroImageSrc", "heroImageAlt", "defaultQuery"]}
      imageKeys={["heroImageSrc"]}
      folder="chrome"
    />
  );
}

export function RichPageEditor({ payload, onChange }: EditorProps) {
  const blocks = asObjectArray(payload["blocks"]);
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={["title", "subtitle", "heroImageSrc", "heroImageAlt"]}
        imageKeys={["heroImageSrc"]}
        folder="pages"
      />
      <ArrayCardEditor
        title="Blocks"
        items={blocks}
        onChange={(next) => onChange({ ...payload, blocks: next })}
        blank={() => ({ heading: "", body: "" })}
        renderFields={(item, update) => (
          <div className="space-y-3">
            <Field label="heading">
              <Input
                className={fieldInputClass}
                value={asString(item["heading"])}
                onChange={(e) => update({ heading: e.target.value })}
              />
            </Field>
            <Field label="body">
              <TextArea
                value={asString(item["body"])}
                onChange={(v) => update({ body: v })}
                rows={5}
              />
            </Field>
          </div>
        )}
      />
    </div>
  );
}

function SkuPicker({
  skus,
  onChange,
  featuredSku,
  onFeaturedChange,
  showFeatured = false,
}: {
  skus: string[];
  onChange: (skus: string[]) => void;
  featuredSku?: string | null;
  onFeaturedChange?: (sku: string | null) => void;
  showFeatured?: boolean;
}) {
  const [skuQuery, setSkuQuery] = useState("");
  const [skuHits, setSkuHits] = useState<{ sku: string; name: string }[]>([]);
  const [previews, setPreviews] = useState<
    Record<string, { name: string; price?: number; image?: string }>
  >({});

  useEffect(() => {
    const q = skuQuery.trim();
    if (q.length < 2) {
      setSkuHits([]);
      return;
    }
    const t = window.setTimeout(() => {
      void listProducts({ q, status: "Published", perPage: 12 })
        .then((res) => setSkuHits(res.items.map((p) => ({ sku: p.sku, name: p.name }))))
        .catch(() => setSkuHits([]));
    }, 350);
    return () => window.clearTimeout(t);
  }, [skuQuery]);

  const skusKey = skus.join("|");
  useEffect(() => {
    let cancelled = false;
    const skuList = skusKey ? skusKey.split("|") : [];
    void (async () => {
      const next: Record<string, { name: string; price?: number; image?: string }> = {};
      await Promise.all(
        skuList.map(async (sku) => {
          try {
            const product = (await getProduct(sku)) as ProductRowWithPhotos;
            const photos = product.photos ?? [];
            const cover =
              photos.find((p) => p.isCover)?.url || photos[0]?.url || undefined;
            next[sku] = { name: product.name, price: product.price, image: cover };
          } catch {
            next[sku] = { name: sku };
          }
        }),
      );
      if (!cancelled) setPreviews(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [skusKey]);

  const moveSku = (from: number, dir: -1 | 1) => {
    const to = from + dir;
    if (to < 0 || to >= skus.length) return;
    const next = [...skus];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {showFeatured ? (
        <Field label="featuredSku">
          <Input
            className={fieldInputClass}
            value={featuredSku ?? ""}
            placeholder="Primary SKU (optional)"
            onChange={(e) => onFeaturedChange?.(e.target.value.trim() || null)}
          />
        </Field>
      ) : null}

      <FieldLabel>Product SKUs</FieldLabel>
      <ul className="mb-3 space-y-2">
        {skus.map((sku, i) => {
          const preview = previews[sku];
          return (
            <li
              key={`${sku}-${i}`}
              className="flex items-center gap-3 rounded-lg border border-[#e8ebe5] bg-[#f7f8f5] px-3 py-2 text-[14px]"
            >
              {preview?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview.image}
                  alt=""
                  className="h-12 w-12 rounded-md object-cover ring-1 ring-[#e3e7e0]"
                />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-md bg-[#e8ebe5] text-[11px] font-bold text-[#6b756f]">
                  —
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-mono font-bold text-[#1d3a27]">{sku}</p>
                <p className="truncate text-[13px] font-medium text-[#3d4642]">
                  {preview?.name ?? "Loading…"}
                  {preview?.price != null
                    ? ` · ₹${preview.price.toLocaleString("en-IN")}`
                    : ""}
                </p>
              </div>
              <span className="flex gap-1">
                <Button type="button" variant="outline" className="h-8 w-8 p-0" onClick={() => moveSku(i, -1)}>
                  <ChevronUp className="h-3.5 w-3.5" />
                </Button>
                <Button type="button" variant="outline" className="h-8 w-8 p-0" onClick={() => moveSku(i, 1)}>
                  <ChevronDown className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => onChange(skus.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </span>
            </li>
          );
        })}
        {skus.length === 0 ? (
          <p className="text-[13px] font-medium text-[#6b756f]">
            No SKUs — search below to add published products.
          </p>
        ) : null}
      </ul>
      <Input
        className={fieldInputClass}
        placeholder="Search published products by name or SKU…"
        value={skuQuery}
        onChange={(e) => setSkuQuery(e.target.value)}
      />
      {skuHits.length > 0 ? (
        <ul className="bilwa-thin-scroll mt-2 max-h-44 overflow-y-auto rounded-lg border border-[#dce3d8] bg-white">
          {skuHits.map((hit) => (
            <li key={hit.sku}>
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[14px] hover:bg-[#eef0ec]"
                onClick={() => {
                  if (!skus.includes(hit.sku)) onChange([...skus, hit.sku]);
                  setSkuQuery("");
                  setSkuHits([]);
                }}
              >
                <span className="font-mono font-bold text-[#0f5a22]">{hit.sku}</span>
                <span className="font-medium text-[#3d4642]">{hit.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type ProductRowWithPhotos = {
  name: string;
  price: number;
  photos?: Array<{ url: string; isCover?: boolean }>;
};

export function ProductShelfEditorEnhanced({ payload, onChange }: EditorProps) {
  const skus = Array.isArray(payload["productSkus"])
    ? (payload["productSkus"] as string[]).map(String)
    : [];

  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={["eyebrow", "title", "subtitle", "viewAllLabel", "viewAllHref"]}
      />
      <SkuPicker
        skus={skus}
        onChange={(next) => onChange({ ...payload, productSkus: next })}
        showFeatured
        featuredSku={
          payload["featuredSku"] == null ? null : asString(payload["featuredSku"]) || null
        }
        onFeaturedChange={(sku) => onChange({ ...payload, featuredSku: sku })}
      />
    </div>
  );
}

export function PdpChromeEditor({ payload, onChange }: EditorProps) {
  const skus = Array.isArray(payload["relatedSkus"])
    ? (payload["relatedSkus"] as string[]).map(String)
    : [];
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={[
          "productTitle",
          "productDescription",
          "relatedEyebrow",
          "relatedTitle",
          "relatedIntro",
          "relatedExploreLabel",
          "relatedExploreHref",
        ]}
      />
      <SkuPicker
        skus={skus}
        onChange={(next) => onChange({ ...payload, relatedSkus: next })}
      />
    </div>
  );
}

export function SearchOverlayEditor({ payload, onChange }: EditorProps) {
  const suggestions = Array.isArray(payload["suggestions"])
    ? (payload["suggestions"] as unknown[]).map(String)
    : [];
  const categories = asObjectArray(payload["categories"]);
  const previewProducts = asObjectArray(payload["previewProducts"]);
  return (
    <div className="space-y-5">
      <ScalarGrid
        payload={payload}
        onChange={onChange}
        keys={[
          "placeholder",
          "suggestionsTitle",
          "categoriesTitle",
          "previewTitle",
          "viewProductLabel",
          "viewAllLabel",
        ]}
      />
      <div>
        <FieldLabel>Suggestions (one per line)</FieldLabel>
        <textarea
          className="min-h-[100px] w-full rounded-md border border-[#d5dbd4] bg-white px-3 py-2 text-[14px] font-semibold"
          value={suggestions.join("\n")}
          onChange={(e) =>
            onChange({
              ...payload,
              suggestions: e.target.value
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
        />
      </div>
      <ArrayCardEditor
        title="Categories"
        items={categories}
        onChange={(next) => onChange({ ...payload, categories: next })}
        blank={() => ({ label: "", href: "" })}
        renderFields={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="label">
              <Input
                className={fieldInputClass}
                value={asString(item["label"])}
                onChange={(e) => update({ label: e.target.value })}
              />
            </Field>
            <Field label="href">
              <Input
                className={fieldInputClass}
                value={asString(item["href"])}
                onChange={(e) => update({ href: e.target.value })}
              />
            </Field>
          </div>
        )}
      />
      <ArrayCardEditor
        title="Preview products"
        items={previewProducts}
        onChange={(next) => onChange({ ...payload, previewProducts: next })}
        blank={() => ({ id: "", label: "", href: "", image: "", alt: "" })}
        renderFields={(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["id", "label", "href", "alt"] as const).map((key) => (
              <Field key={key} label={key}>
                <Input
                  className={fieldInputClass}
                  value={asString(item[key])}
                  onChange={(e) => update({ [key]: e.target.value })}
                />
              </Field>
            ))}
            <Field label="image" className="sm:col-span-2">
              <ImageField
                folder="search"
                value={asString(item["image"])}
                onChange={(url) => update({ image: url })}
                onAltSuggested={(alt) => {
                  if (!asString(item["alt"])) update({ alt });
                }}
              />
            </Field>
          </div>
        )}
      />
    </div>
  );
}

export function CommerceChromeEditor({ payload, onChange }: EditorProps) {
  return (
    <ScalarGrid
      payload={payload}
      onChange={onChange}
      keys={[
        "eyebrow",
        "title",
        "heading",
        "subtitle",
        "crumbCurrent",
        "continue",
        "continueLabel",
        "continueHref",
        "summaryTitle",
        "checkout",
        "emptyMessage",
        "identifyTitle",
        "deliveryTitle",
        "reviewTitle",
        "heroImageSrc",
        "heroImageAlt",
        "cardHeading",
        "cardSubtitle",
      ]}
      imageKeys={["heroImageSrc"]}
      folder="commerce"
    />
  );
}

export function FormChromeEditor({ payload, onChange }: EditorProps) {
  return (
    <ScalarGrid
      payload={payload}
      onChange={onChange}
      keys={[
        "heading",
        "lead",
        "visualHeading",
        "visualSubtitle",
        "heroImageSrc",
        "heroImageAlt",
        "submitLabel",
        "caption",
        "consentText",
        "doneHeading",
        "requirementsPlaceholder",
      ]}
      imageKeys={["heroImageSrc"]}
      folder="forms"
    />
  );
}

/** Collapsed JSON fallback for unknown / advanced edits. */
export function AdvancedJsonEditor({ payload, onChange }: EditorProps) {
  const [jsonText, setJsonText] = useState(() => JSON.stringify(payload, null, 2));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setJsonText(JSON.stringify(payload, null, 2));
  }, [payload]);

  return (
    <details
      className="rounded-xl border border-dashed border-[#cfd6cb] bg-[#fafbf8]"
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
    >
      <summary className="cursor-pointer list-none px-4 py-3 text-[13px] font-extrabold uppercase tracking-[0.06em] text-[#5a6560] [&::-webkit-details-marker]:hidden">
        Advanced JSON {open ? "▾" : "▸"}
      </summary>
      <div className="border-t border-[#e8ebe5] px-4 pb-4 pt-3">
        <textarea
          className={cn(
            "bilwa-thin-scroll min-h-[180px] w-full rounded-lg border border-[#d5dbd4] bg-white p-3.5 font-mono text-[13px] font-medium leading-relaxed text-[#1d3a27] outline-none focus:border-[#0f5a22]/40 focus:ring-2 focus:ring-[#0f5a22]/15",
          )}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          onBlur={() => {
            try {
              onChange(JSON.parse(jsonText) as Record<string, unknown>);
            } catch {
              toast.error("Invalid JSON — fix before saving");
            }
          }}
        />
      </div>
    </details>
  );
}
