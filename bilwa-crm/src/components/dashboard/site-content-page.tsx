"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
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
  importLandingMedia,
  listLandingContent,
  patchLandingSection,
  seedLandingContent,
  type LandingSection,
} from "@/lib/crm-api";
import { cn } from "@/lib/utils";
import {
  asLink,
  asLinkArray,
  asString,
  Field,
  FieldLabel,
  fieldInputClass,
  LinkRowsEditor,
} from "@/components/dashboard/site-content/fields";
import { NavMenuEditor } from "@/components/dashboard/site-content/nav-menu-editor";
import { ImageField } from "@/components/dashboard/media/image-field";
import {
  AdvancedJsonEditor,
  CollectionTilesEditor,
  CommerceChromeEditor,
  ConfidenceEditor,
  FormChromeEditor,
  HowItWorksEditor,
  LegacyStoryEditor,
  ListPageChromeEditor,
  MetalRatesEditor,
  OccasionTabsEditor,
  PdpChromeEditor,
  ProductShelfEditorEnhanced,
  RichPageEditor,
  SearchOverlayEditor,
  SmallDenominationsEditor,
} from "@/components/dashboard/site-content/typed-section-editors";

const LANDING_PREVIEW_URL = (
  process.env["NEXT_PUBLIC_LANDING_URL"] ?? "http://localhost:8000"
).replace(/\/$/, "");

const PAGE_OPTIONS: { value: string; label: string }[] = [
  { value: "global", label: "Global (nav & footer)" },
  { value: "home", label: "Home" },
  { value: "gifting", label: "Gifting" },
  { value: "corporate-gifting", label: "Corporate gifting" },
  { value: "gold-coins-and-bars", label: "Gold coins & bars" },
  { value: "silver-coins-and-bars", label: "Silver coins & bars" },
  { value: "rudraksh", label: "Rudraksh" },
  { value: "gemstones", label: "Gemstones" },
  { value: "signature-collection", label: "Signature collection" },
  { value: "best-sellers", label: "Best sellers" },
  { value: "search", label: "Search" },
  { value: "search-discover", label: "Search discover" },
  { value: "contact", label: "Contact" },
  { value: "faq", label: "FAQ" },
  { value: "policies", label: "Policies" },
  { value: "privacy", label: "Privacy" },
  { value: "terms", label: "Terms" },
  { value: "refund", label: "Refund" },
  { value: "make-it-personal", label: "Make it personal" },
  { value: "pdp-lakshmi-gold", label: "PDP Lakshmi gold" },
  { value: "pdp-lakshmi-silver", label: "PDP Lakshmi silver" },
  { value: "pdp-five-mukhi", label: "PDP Five mukhi" },
  { value: "bag", label: "Bag" },
  { value: "wishlist", label: "Wishlist" },
  { value: "checkout", label: "Checkout" },
  { value: "login", label: "Login" },
  { value: "my-account", label: "My account" },
  { value: "corporate-enquiry", label: "Corporate enquiry" },
  { value: "gifting-enquiry", label: "Gifting enquiry" },
];


const FOOTER_LINK_KEYS = [
  { key: "shopLinks", label: "Shop links" },
  { key: "careLinks", label: "Care links" },
  { key: "accountLinks", label: "Account links" },
  { key: "aboutLinks", label: "About links" },
  { key: "legalLinks", label: "Legal links" },
] as const;

function FooterPayloadEditor({
  payload,
  onChange,
}: {
  payload: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const preCtaRaw = payload["preCta"];
  const preCta =
    preCtaRaw && typeof preCtaRaw === "object" && !Array.isArray(preCtaRaw)
      ? (preCtaRaw as Record<string, unknown>)
      : {};
  const primary = asLink(preCta["primary"]);
  const secondary = asLink(preCta["secondary"]);

  const setPreCta = (patch: Record<string, unknown>) => {
    onChange({ ...payload, preCta: { ...preCta, ...patch } });
  };

  return (
    <div className="space-y-5">
      <fieldset className="rounded-xl border border-[#dce3d8] bg-[#fafbf8] p-4">
        <legend className="px-1.5 text-[14px] font-extrabold text-[#1d3a27]">Pre-CTA band</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {(["eyebrow", "headline", "subcopy", "imageSrc", "imageAlt"] as const).map((k) => (
            <Field
              key={k}
              label={k}
              className={
                k === "subcopy" || k === "headline" || k === "imageSrc" ? "sm:col-span-2" : undefined
              }
            >
              {k === "imageSrc" ? (
                <ImageField
                  folder="site"
                  value={asString(preCta[k])}
                  onChange={(url) => setPreCta({ [k]: url })}
                />
              ) : (
                <Input
                  className={fieldInputClass}
                  value={asString(preCta[k])}
                  onChange={(e) => setPreCta({ [k]: e.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel>Primary CTA</FieldLabel>
            <div className="flex gap-2">
              <Input
                className={cn(fieldInputClass, "w-[140px]")}
                placeholder="Label"
                value={primary.label}
                onChange={(e) => setPreCta({ primary: { ...primary, label: e.target.value } })}
              />
              <Input
                className={cn(fieldInputClass, "flex-1")}
                placeholder="Href"
                value={primary.href}
                onChange={(e) => setPreCta({ primary: { ...primary, href: e.target.value } })}
              />
            </div>
          </div>
          <div>
            <FieldLabel>Secondary CTA</FieldLabel>
            <div className="flex gap-2">
              <Input
                className={cn(fieldInputClass, "w-[140px]")}
                placeholder="Label"
                value={secondary.label}
                onChange={(e) => setPreCta({ secondary: { ...secondary, label: e.target.value } })}
              />
              <Input
                className={cn(fieldInputClass, "flex-1")}
                placeholder="Href"
                value={secondary.href}
                onChange={(e) => setPreCta({ secondary: { ...secondary, href: e.target.value } })}
              />
            </div>
          </div>
        </div>
      </fieldset>

      {FOOTER_LINK_KEYS.map(({ key, label }) => (
        <div key={key}>
          <FieldLabel>{label}</FieldLabel>
          <LinkRowsEditor
            rows={asLinkArray(payload[key])}
            onChange={(rows) => onChange({ ...payload, [key]: rows })}
          />
        </div>
      ))}

      <Field label="Newsletter prompt">
        <Input
          className={fieldInputClass}
          value={asString(payload["newsletterPrompt"])}
          onChange={(e) => onChange({ ...payload, newsletterPrompt: e.target.value })}
        />
      </Field>
    </div>
  );
}

const SLIDE_KEYS = [
  "id",
  "number",
  "eyebrow",
  "headlineLine1",
  "headlineLine2",
  "descriptionLine1",
  "descriptionLine2",
  "primaryCtaText",
  "primaryCtaHref",
  "secondaryCtaText",
  "secondaryCtaHref",
  "upNextTitle",
  "imageSrc",
  "imageAlt",
  "seriesTag",
] as const;

const SLIDE_FIELD_GROUPS: {
  title: string;
  fields: { key: (typeof SLIDE_KEYS)[number]; span?: 1 | 2; narrow?: boolean }[];
}[] = [
  {
    title: "Identity",
    fields: [
      { key: "id" },
      { key: "number", narrow: true },
      { key: "seriesTag" },
      { key: "eyebrow", span: 2 },
    ],
  },
  {
    title: "Copy",
    fields: [
      { key: "headlineLine1", span: 2 },
      { key: "headlineLine2", span: 2 },
      { key: "descriptionLine1", span: 2 },
      { key: "descriptionLine2", span: 2 },
    ],
  },
  {
    title: "CTAs",
    fields: [
      { key: "primaryCtaText" },
      { key: "primaryCtaHref" },
      { key: "secondaryCtaText" },
      { key: "secondaryCtaHref" },
      { key: "upNextTitle", span: 2 },
    ],
  },
  {
    title: "Media",
    fields: [
      { key: "imageSrc", span: 2 },
      { key: "imageAlt", span: 2 },
    ],
  },
];

function HeroCarouselEditor({
  payload,
  onChange,
}: {
  payload: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const slides = Array.isArray(payload["slides"])
    ? (payload["slides"] as Record<string, unknown>[])
    : [];

  const updateSlide = (index: number, patch: Record<string, unknown>) => {
    const next = slides.map((s, i) => (i === index ? { ...s, ...patch } : s));
    onChange({ ...payload, slides: next });
  };

  return (
    <div className="space-y-4">
      {slides.map((slide, i) => (
        <details
          key={i}
          className="group overflow-hidden rounded-xl border border-[#dce3d8] bg-white open:shadow-[0_1px_3px_rgba(30,50,30,0.06)]"
          open={i === 0}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-[#f7f8f5] px-4 py-3.5 text-[15px] font-extrabold text-[#1d3a27] [&::-webkit-details-marker]:hidden">
            <span>
              Slide {i + 1}
              <span className="ml-2 text-[13px] font-semibold text-[#6b756f]">
                {asString(slide["id"], `slide-${i}`)}
              </span>
            </span>
            <span className="rounded-md bg-white px-2 py-0.5 text-[12px] font-bold text-[#5a6560] ring-1 ring-[#e3e7e0]">
              {asString(slide["number"], String(i + 1).padStart(2, "0"))}
            </span>
          </summary>

          <div className="space-y-4 p-4">
            {SLIDE_FIELD_GROUPS.map((group) => (
              <div
                key={group.title}
                className="rounded-lg border border-[#e8ebe5] bg-[#fafbf8] p-3.5"
              >
                <p className="mb-3 text-[12px] font-extrabold uppercase tracking-[0.08em] text-[#5a6560]">
                  {group.title}
                </p>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {group.fields.map(({ key, span, narrow }) => (
                    <Field
                      key={key}
                      label={key}
                      className={cn(span === 2 && "sm:col-span-2", narrow && "sm:max-w-[140px]")}
                    >
                      {key === "imageSrc" ? (
                        <ImageField
                          folder="hero"
                          value={asString(slide[key])}
                          onChange={(url) => updateSlide(i, { [key]: url })}
                          onAltSuggested={(alt) => {
                            if (!asString(slide["imageAlt"])) updateSlide(i, { imageAlt: alt });
                          }}
                        />
                      ) : (
                        <Input
                          className={fieldInputClass}
                          value={asString(slide[key])}
                          onChange={(e) => updateSlide(i, { [key]: e.target.value })}
                        />
                      )}
                    </Field>
                  ))}
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              className="h-9 gap-1.5 text-[13px] font-bold text-[#8a3b2a] hover:bg-[#fdf0ec] hover:text-[#8a3b2a]"
              onClick={() => onChange({ ...payload, slides: slides.filter((_, j) => j !== i) })}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove slide
            </Button>
          </div>
        </details>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-10 gap-1.5 text-[14px] font-bold"
        onClick={() =>
          onChange({
            ...payload,
            slides: [
              ...slides,
              Object.fromEntries(
                SLIDE_KEYS.map((k) => [k, k === "id" ? `slide-${slides.length + 1}` : ""]),
              ),
            ],
          })
        }
      >
        <Plus className="h-4 w-4" />
        Add slide
      </Button>
    </div>
  );
}

function PayloadEditor({
  section,
  draft,
  onChange,
}: {
  section: LandingSection;
  draft: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  let editor: ReactNode;
  switch (section.type) {
    case "nav":
      editor = <NavMenuEditor payload={draft} onChange={onChange} />;
      break;
    case "footer":
      editor = <FooterPayloadEditor payload={draft} onChange={onChange} />;
      break;
    case "hero_carousel":
      editor = <HeroCarouselEditor payload={draft} onChange={onChange} />;
      break;
    case "product_shelf":
      editor = <ProductShelfEditorEnhanced payload={draft} onChange={onChange} />;
      break;
    case "metal_rates":
      editor = <MetalRatesEditor payload={draft} onChange={onChange} />;
      break;
    case "collection_tiles":
      editor = <CollectionTilesEditor payload={draft} onChange={onChange} />;
      break;
    case "legacy_story":
      editor = <LegacyStoryEditor payload={draft} onChange={onChange} />;
      break;
    case "small_denominations":
      editor = <SmallDenominationsEditor payload={draft} onChange={onChange} />;
      break;
    case "occasion_tabs":
      editor = <OccasionTabsEditor payload={draft} onChange={onChange} />;
      break;
    case "how_it_works":
      editor = <HowItWorksEditor payload={draft} onChange={onChange} />;
      break;
    case "confidence":
      editor = <ConfidenceEditor payload={draft} onChange={onChange} />;
      break;
    case "list_page_chrome":
      editor = <ListPageChromeEditor payload={draft} onChange={onChange} />;
      break;
    case "rich_page":
      editor = <RichPageEditor payload={draft} onChange={onChange} />;
      break;
    case "pdp_chrome":
      editor = <PdpChromeEditor payload={draft} onChange={onChange} />;
      break;
    case "search_overlay":
      editor = <SearchOverlayEditor payload={draft} onChange={onChange} />;
      break;
    case "commerce_chrome":
      editor = <CommerceChromeEditor payload={draft} onChange={onChange} />;
      break;
    case "form_chrome":
      editor = <FormChromeEditor payload={draft} onChange={onChange} />;
      break;
    default:
      editor = (
        <p className="mb-3 text-[14px] font-medium text-[#6b756f]">
          No typed editor for <span className="font-bold">{section.type}</span> — use JSON below.
        </p>
      );
  }

  return (
    <div className="space-y-5">
      {editor}
      <AdvancedJsonEditor payload={draft} onChange={onChange} />
    </div>
  );
}

export function SiteContentPage() {
  const [pageKey, setPageKey] = useState("home");
  const [items, setItems] = useState<LandingSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [payloadDraft, setPayloadDraft] = useState<Record<string, unknown>>({});
  const [savingPayload, setSavingPayload] = useState(false);
  const [labelDraft, setLabelDraft] = useState("");
  const [sortDraft, setSortDraft] = useState("0");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listLandingContent(pageKey);
      setItems(res.items);
      setSelectedId((prev) => {
        if (prev && res.items.some((i) => i.id === prev)) return prev;
        return res.items[0]?.id ?? null;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load site content");
    } finally {
      setLoading(false);
    }
  }, [pageKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const sorted = useMemo(
    () => [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)),
    [items],
  );

  const selected = useMemo(
    () => sorted.find((s) => s.id === selectedId) ?? null,
    [sorted, selectedId],
  );

  useEffect(() => {
    if (selected) {
      setPayloadDraft(structuredClone(selected.payload ?? {}));
      setLabelDraft(selected.label);
      setSortDraft(String(selected.sortOrder));
    } else {
      setPayloadDraft({});
      setLabelDraft("");
      setSortDraft("0");
    }
  }, [selected?.id, selected?.updatedAt]);

  async function onSeed() {
    const ok = window.confirm(
      "Seed missing landing sections from defaults?\n\nExisting sections are never overwritten.",
    );
    if (!ok) return;
    try {
      const res = await seedLandingContent();
      toast.success(`Seeded ${res.created} sections (${res.skipped} already present)`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Seed failed");
    }
  }

  async function onImportMedia() {
    const ok = window.confirm(
      "Import landing images from the server public folder into MinIO?\n\nThis rewrites /images/… URLs in CMS payloads and product photos. Safe to run more than once.",
    );
    if (!ok) return;
    try {
      const res = await importLandingMedia();
      toast.success(
        `Imported media · ${res.images} files · ${res.sections} sections · ${res.products} products`,
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import media failed");
    }
  }

  function previewHrefForPage(key: string) {
    const map: Record<string, string> = {
      global: "/",
      home: "/",
      gifting: "/gifting",
      "corporate-gifting": "/corporate-gifting",
      "gold-coins-and-bars": "/gold-silver/gold-coins-and-bars",
      "silver-coins-and-bars": "/gold-silver/silver-coins-and-bars",
      rudraksh: "/rudraksh",
      gemstones: "/gemstones",
      "signature-collection": "/signature-collection",
      "best-sellers": "/best-sellers",
      search: "/search",
      "search-discover": "/search",
      contact: "/contact",
      faq: "/faq",
      policies: "/policies",
      privacy: "/privacy",
      terms: "/terms",
      refund: "/refund",
      "make-it-personal": "/make-it-personal",
      "pdp-lakshmi-gold": "/gold-silver/lakshmi-gold-coin",
      "pdp-lakshmi-silver": "/gold-silver/lakshmi-silver-coin",
      "pdp-five-mukhi": "/rudraksh/five-mukhi",
      bag: "/bag",
      wishlist: "/wishlist",
      checkout: "/checkout",
      login: "/login",
      "my-account": "/my-account",
      "corporate-enquiry": "/corporate-gifting/signature#enquiry",
      "gifting-enquiry": "/gifting/enquiry",
    };
    return `${LANDING_PREVIEW_URL}${map[key] ?? "/"}`;
  }

  async function toggleEnabled(section: LandingSection) {
    try {
      await patchLandingSection(section.id, { enabled: !section.enabled });
      toast.success(section.enabled ? "Section disabled" : "Section enabled");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function saveAll() {
    if (!selected) return;
    setSavingPayload(true);
    try {
      const label = labelDraft.trim();
      const sortOrder = Number.parseInt(sortDraft, 10);
      const meta: { label?: string; sortOrder?: number; payload: Record<string, unknown> } = {
        payload: payloadDraft,
      };
      if (label && label !== selected.label) meta.label = label;
      if (!Number.isNaN(sortOrder) && sortOrder !== selected.sortOrder) meta.sortOrder = sortOrder;

      await patchLandingSection(selected.id, meta);
      toast.success("Section saved");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingPayload(false);
    }
  }

  const metaDirty =
    !!selected &&
    (labelDraft.trim() !== selected.label ||
      Number.parseInt(sortDraft, 10) !== selected.sortOrder);

  return (
    <CrmListPage
      title="Site content"
      subtitle="Edit landing-page sections, payloads and visibility per page"
      actions={
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5a6560]">
              Page
            </span>
            <Select value={pageKey} onValueChange={setPageKey}>
              <SelectTrigger className="h-11 w-[260px] bg-white text-[15px] font-semibold">
                <SelectValue placeholder="Page" />
              </SelectTrigger>
              <SelectContent>
                {PAGE_OPTIONS.map((p) => (
                  <SelectItem key={p.value} value={p.value} className="text-[15px] font-medium">
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-4 text-[15px] font-bold"
            onClick={() => void onSeed()}
          >
            Seed defaults
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-4 text-[15px] font-bold"
            onClick={() => void onImportMedia()}
          >
            Import media
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-1.5 px-4 text-[15px] font-bold"
            onClick={() => window.open(previewHrefForPage(pageKey), "_blank", "noopener,noreferrer")}
          >
            <ExternalLink className="h-4 w-4" />
            Preview page
          </Button>
        </div>
      }
    >
      {loading ? (
        <p className="py-12 text-center text-[16px] font-semibold text-[#3d4642]">Loading…</p>
      ) : sorted.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-[#cfd6cb] bg-[#fafbf8] px-6 py-14 text-center">
          <p className="text-[18px] font-extrabold text-[#1b2320]">No sections yet</p>
          <p className="mt-2 text-[15px] font-medium text-[#3d4642]">
            Click <span className="font-extrabold">Seed defaults</span> to load templates.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
          <ul className="bilwa-thin-scroll max-h-[min(72vh,820px)] space-y-1.5 overflow-y-auto rounded-xl border border-[#dce3d8] bg-[#f4f7f2] p-2.5">
            {sorted.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(section.id)}
                  className={cn(
                    "w-full rounded-lg px-3.5 py-3 text-left transition-colors",
                    selectedId === section.id
                      ? "bg-white shadow-sm ring-1 ring-[#0f5a22]/30"
                      : "hover:bg-white/85",
                    !section.enabled && "opacity-70",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-extrabold text-[#1d3a27]">
                      {section.label}
                    </span>
                    {!section.enabled ? (
                      <span className="rounded-md bg-[#fde8d0] px-1.5 py-0.5 text-[11px] font-extrabold text-[#9a5d05]">
                        Off
                      </span>
                    ) : (
                      <span className="rounded-md bg-[#dff0d4] px-1.5 py-0.5 text-[11px] font-extrabold text-[#0b3d17]">
                        Live
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[12px] font-semibold text-[#6b756f]">
                    {section.sectionKey} · {section.type} · #{section.sortOrder}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#dce3d8] bg-white">
              <div className="border-b border-[#e8ebe5] bg-[#f7f8f5] px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-3">
                    <Field label="Label">
                      <Input
                        className={cn(fieldInputClass, "w-56 font-extrabold")}
                        value={labelDraft}
                        onChange={(e) => setLabelDraft(e.target.value)}
                      />
                    </Field>
                    <Field label="Sort order">
                      <Input
                        type="number"
                        className={cn(fieldInputClass, "w-24")}
                        value={sortDraft}
                        onChange={(e) => setSortDraft(e.target.value)}
                      />
                    </Field>
                    <span className="mb-0.5 rounded-md bg-[#e6ebe3] px-2.5 py-1.5 text-[13px] font-bold text-[#3d4642]">
                      {selected.type}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4 text-[14px] font-bold"
                    onClick={() => void toggleEnabled(selected)}
                  >
                    {selected.enabled ? "Disable section" : "Enable section"}
                  </Button>
                </div>
              </div>

              <div className="bilwa-thin-scroll max-h-[min(58vh,640px)] flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                <p className="mb-4 text-[13px] font-extrabold uppercase tracking-[0.08em] text-[#5a6560]">
                  Payload
                </p>
                <PayloadEditor
                  section={selected}
                  draft={payloadDraft}
                  onChange={setPayloadDraft}
                />
              </div>

              <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e7e0] bg-white px-4 py-3.5 sm:px-5">
                <p className="text-[13px] font-semibold text-[#6b756f]">
                  {metaDirty
                    ? "Unsaved label / sort changes included"
                    : "Save writes label, sort order, and payload"}
                </p>
                <Button
                  type="button"
                  className="h-11 min-w-[140px] bg-[#0f5a22] px-5 text-[15px] font-bold text-white hover:bg-[#0b4a1b]"
                  disabled={savingPayload}
                  onClick={() => void saveAll()}
                >
                  {savingPayload ? "Saving…" : "Save section"}
                </Button>
              </div>
            </section>
          ) : (
            <p className="py-12 text-center text-[15px] font-semibold text-[#3d4642]">
              Select a section to edit.
            </p>
          )}
        </div>
      )}
    </CrmListPage>
  );
}
