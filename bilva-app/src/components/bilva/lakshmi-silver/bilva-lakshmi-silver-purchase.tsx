"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Minus, Plus, ShoppingBag } from "lucide-react";
import { BILVA_SITE_FRAME_CLASS, BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { BAG_PATH, CHECKOUT_PATH } from "@/lib/bilva-collection-routes";
import { LAKSHMI_SILVER_COIN_DATA } from "@/data/bilva/lakshmi-silver-coin";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import { resolvePurchaseCopy } from "@/lib/bilva-catalog-purchase";
import { enquiry } from "@/lib/bilva-product-design";
import { formatInrRate } from "@/lib/bilva-landing-content";
import { apiBase } from "@/lib/bilva-api-base";
import type { CatalogProductCard } from "@/lib/bilva-landing-content";

function SpecIcon({ name }: { name: "purity" | "weight" | "finish" | "gift" }) {
  const common = {
    width: 48,
    height: 48,
    viewBox: "0 0 36 36",
    fill: "none",
    stroke: "#1A3328",
    strokeWidth: 1.35,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (name === "purity") {
    return (
      <svg {...common}>
        <path d="M9 13.5h18l2.6 4H6.4l2.6-4Z" />
        <path d="M6.4 17.5h23.2V26H6.4z" />
        <path d="M11.5 21.2h13" />
      </svg>
    );
  }
  if (name === "weight") {
    return (
      <svg {...common}>
        <circle cx="18" cy="5.2" r="1.1" fill="#1A3328" stroke="none" />
        <path d="M18 6.2v4.2" />
        <path d="M6 12.2h24" />
        <path d="M9.2 12.2 6.2 19.6h6.4L9.2 12.2Z" />
        <path d="M26.8 12.2 23.8 19.6h6.4l-3.4-7.4Z" />
        <path d="M18 10.2v16.2" />
        <path d="M12 26.6h12" />
      </svg>
    );
  }
  if (name === "finish") {
    return (
      <svg {...common}>
        <path d="M18 29c0-5 1.6-8.2 1.6-12.2C19.6 11.2 18 7 18 7s-1.6 4.2-1.6 9.8C16.4 20.8 18 24 18 29Z" />
        <path d="M18 17.2c-4.6.4-8.4 2.6-9.8 5.4 3.4.2 6.6-1 9.8-2.6 3.2 1.6 6.4 2.8 9.8 2.6-1.4-2.8-5.2-5-9.8-5.4Z" />
        <path d="M18 14.2C14.8 12.4 12.4 9.6 12.4 7.4c2.2 1.4 3.8 3.6 5.6 5.4 1.8-1.8 3.4-4 5.6-5.4 0 2.2-2.4 5-5.6 6.8Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="6" y="15.5" width="24" height="13" rx="1.2" />
      <path d="M6 15.5h24V12.2H6z" />
      <path d="M18 12.2V28.5" />
      <path d="M18 12.2c-2.4-3.6-7.2-3.8-7.2-.4 0 2.2 4 2.8 7.2 2.8" />
      <path d="M18 12.2c2.4-3.6 7.2-3.8 7.2-.4 0 2.2-4 2.8-7.2 2.8" />
    </svg>
  );
}

function PackIcon({ id }: { id: string }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 22 22",
    fill: "none",
    stroke: "#1A3328",
    strokeWidth: 1.2,
    "aria-hidden": true as const,
  };
  if (id === "box") {
    return (
      <svg {...common}>
        <rect x="3" y="9" width="16" height="9" />
        <path d="M3 9h16V7H3z" />
        <path d="M11 7v11" />
        <path d="M11 7c-1.4-2-4.4-2.2-4.4-.2 0 1.3 2.6 1.8 4.4 1.8" />
        <path d="M11 7c1.4-2 4.4-2.2 4.4-.2 0 1.3-2.6 1.8-4.4 1.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M6 9.5h10l-1 9H7l-1-9Z" />
      <path d="M8 9.5V8a3 3 0 0 1 6 0v1.5" />
    </svg>
  );
}

function silverPiece(product?: CatalogProductCard | null, title?: string) {
  return /bar/i.test(`${product?.productType ?? ""} ${product?.title ?? ""} ${title ?? ""}`)
    ? "bar"
    : "coin";
}

export function BilvaLakshmiSilverPurchase({
  catalog,
  cmsTitle,
  cmsDescription,
  ratePerGram: liveRate,
  weights = [],
  embedded = false,
}: {
  catalog?: CatalogProductCard | null;
  cmsTitle?: string;
  cmsDescription?: string;
  ratePerGram?: number | null;
  weights?: CatalogProductCard[];
  embedded?: boolean;
}) {
  const data = LAKSHMI_SILVER_COIN_DATA;
  const piece = silverPiece(catalog, cmsTitle);
  const copy = resolvePurchaseCopy({
    catalog,
    cmsTitle,
    cmsDescription,
    title: data.product.title,
    description: /lakshmi/i.test(`${catalog?.title ?? ""} ${cmsTitle ?? ""}`)
      ? data.product.description
      : piece === "bar"
        ? "A finely-crafted silver bar, made for keeping, gifting and marking an occasion."
        : "A finely-crafted silver coin, a timeless piece for keeping and gifting.",
  });
  const product = {
    ...data.product,
    title: copy.title,
    description: copy.description,
    specs: data.product.specs.map((spec) => {
      if (spec.id === "purity" && catalog?.purity) {
        return {
          ...spec,
          value: /silver/i.test(catalog.purity) ? catalog.purity : `${catalog.purity} Silver`,
        };
      }
      if (spec.id === "finish" && catalog?.finish) return { ...spec, value: catalog.finish };
      return spec;
    }),
  };
  const { purchase } = data;
  const router = useRouter();
  const bag = useBilvaBag();
  const purity = (catalog?.purity || "999").replace(/\s*silver\s*/i, "").trim();
  const standard = piece === "bar" ? [20, 50, 100, 250] : [10, 20, 50, 100];
  const known = [catalog, ...weights].filter((item): item is CatalogProductCard => Boolean(item));
  const choices = Array.from(
    new Set([...standard, ...known.map((item) => item.weightG ?? 0)].filter((grams) => grams > 0)),
  )
    .sort((a, b) => a - b)
    .map((grams) => ({
      label: `${grams} g`,
      product: known.find((item) => item.weightG === grams) ?? null,
    }));
  const [weight, setWeight] = useState(catalog?.weightG ? `${catalog.weightG} g` : choices[0]?.label ?? "20 g");
  const [packaging, setPackaging] = useState("box");
  const [qty, setQty] = useState(1);
  const [pin, setPin] = useState("");
  const [pinNote, setPinNote] = useState("");

  const grams = Number.parseInt(weight, 10);
  const rateUnit = liveRate != null && liveRate > 0 ? Math.round(grams * liveRate) : null;
  const unit = copy.unitPrice ?? rateUnit;
  const total = unit == null ? null : unit * qty;
  const rateLabel = liveRate != null && liveRate > 0 ? formatInrRate(liveRate) : null;

  const addPiece = (href: string) => {
    if (unit == null || unit <= 0) return;
    if (!copy.sku) {
      window.alert(
        "This page has no live catalog SKU yet. Open the piece from the catalogue, then add it to your bag.",
      );
      return;
    }
    bag.add({
      id: copy.sku,
      title: product.title,
      subtitle: copy.subtitle || weight,
      href: copy.href || href,
      image: copy.imageSrc || "/images/bilva/bestseller-silver-coin-master.webp",
      alt: copy.imageAlt || product.title,
      price: `₹${Math.round(unit).toLocaleString("en-IN")}`,
      unitPrice: unit,
      quantity: qty,
    });
    router.push(href);
  };

  return (
    <section id="purchase" className={embedded ? "w-full" : "w-full select-none bg-[#FAF7F2] py-0"}>
      <div className={embedded ? "py-8 sm:py-10" : `${BILVA_SITE_FRAME_CLASS} bg-[#F4F0E6] py-10 sm:py-12 lg:py-14`}>
        <div className={embedded ? "" : BILVA_SITE_SHELL_CLASS}>
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div>
              <span className="font-sans text-[12px] font-medium uppercase tracking-[0.32em] text-[#8A9690]">
                {product.eyebrow}
              </span>
              {embedded ? (
                <h1 className="mt-2 font-serif text-[clamp(2.75rem,4.2vw,3.5rem)] font-medium leading-[1.05] tracking-[-0.02em] text-[#163028]">
                  {product.title}
                </h1>
              ) : (
                <h2 className="mt-2 font-serif text-[clamp(2.75rem,4.2vw,3.5rem)] font-medium leading-[1.05] tracking-[-0.02em] text-[#163028]">
                  {product.title}
                </h2>
              )}
              <span className="mt-3.5 block h-[2px] w-12 bg-[#C4A15A]" aria-hidden />
              <p className="mt-4 max-w-[28rem] font-serif text-[22px] font-medium leading-[1.38] text-[#243830] sm:text-[24px]">
                {product.description}
              </p>

              <div className="mt-9 flex max-w-xl flex-col gap-7 sm:gap-8">
                {product.specs.map((spec) => (
                  <div
                    key={spec.id}
                    className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-x-8"
                  >
                    <span className="flex h-12 w-12 items-center justify-center">
                      <SpecIcon name={spec.icon} />
                    </span>
                    <div>
                      <p className="font-sans text-[20px] font-bold leading-none text-[#163028]">
                        {spec.label}
                      </p>
                      <p className="mt-1.5 font-sans text-[18px] font-medium leading-snug text-[#3A4F46] sm:text-[20px]">
                        {spec.id === "weight" ? weight : spec.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[18px] bg-[#E7ECDD] p-6 sm:p-7">
              <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3D5348]">
                Select weight (Silver {purity})
              </span>
              <div className="mt-3 grid grid-cols-4 gap-2.5">
                {choices.map((item) => {
                  const selected = weight === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        if (item.product && item.product.sku !== catalog?.sku && item.product.href) {
                          router.push(item.product.href);
                          return;
                        }
                        if (!item.product && catalog) {
                          router.push(enquiry(catalog, `Please confirm availability in ${item.label}`));
                          return;
                        }
                        setWeight(item.label);
                      }}
                      className={`h-11 cursor-pointer rounded-[8px] border font-sans text-[15px] font-medium transition-colors ${
                        selected
                          ? "border-[#1A3324] bg-[#1A3324] text-white"
                          : "border-[#C5C9B4] bg-[#E7ECDD] text-[#1A3324]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <span className="mt-5 block font-sans text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3D5348]">
                {purchase.packagingLabel}
              </span>
              <div className="mt-3 flex flex-col gap-2">
                {purchase.packaging.map((option) => {
                    const selected = packaging === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setPackaging(option.id)}
                        className={`flex h-[4.25rem] cursor-pointer items-center gap-3 rounded-[10px] border bg-white px-3.5 text-left ${
                          selected ? "border-[#1A3324]" : "border-[#E4E7D8]"
                        }`}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-[#E4E6D8] bg-white">
                          <PackIcon id={option.id} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-sans text-[15.5px] font-semibold text-[#1A3324]">
                            {option.title}
                          </span>
                          <span className="mt-0.5 block font-sans text-[13.5px] text-[#6A736C]">
                            {option.detail}
                          </span>
                        </span>
                        <span
                          className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                            selected ? "border-[#1A3324]" : "border-[#C5C8BA]"
                          }`}
                        >
                          {selected ? <span className="h-2.5 w-2.5 rounded-full bg-[#1A3324]" /> : null}
                        </span>
                      </button>
                    );
                  })}
              </div>

              <span className="mt-5 block font-sans text-[12px] font-semibold uppercase tracking-[0.16em] text-[#3D5348]">
                {purchase.quantityLabel}
              </span>
              <div className="mt-2 inline-flex h-11 items-center rounded-[8px] border border-[#C5C9B4] bg-[#E7ECDD]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center text-[#1A3324]"
                >
                  <Minus size={15} strokeWidth={1.75} />
                </button>
                <span className="min-w-[1.75rem] text-center font-sans text-[15px] font-medium text-[#1A3324]">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center text-[#1A3324]"
                >
                  <Plus size={15} strokeWidth={1.75} />
                </button>
              </div>

              <div className="mt-5 flex items-end justify-between gap-4">
                <div>
                  <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-[#5C6B62]">
                    {purchase.priceLabel}
                  </span>
                  <p className="mt-1 font-serif text-[36px] font-semibold leading-none text-[#1A3324] sm:text-[40px]">
                    {total == null ? "Rate unavailable" : `₹${total.toLocaleString("en-IN")}`}
                  </p>
                  <p className="mt-1.5 font-sans text-[14.5px] text-[#5C6B62]">
                    For {weight} (Silver {purity})
                  </p>
                </div>
                <div className="text-right">
                  <span className="block max-w-[10.5rem] font-sans text-[11px] font-semibold uppercase leading-tight tracking-[0.1em] text-[#5C6B62]">
                    {purchase.rateLabel}
                  </span>
                  <p className="mt-1 font-serif text-[20px] font-semibold leading-none text-[#1A3324]">
                    {rateLabel ? `${rateLabel} / g` : "Unavailable"}
                  </p>
                  <p className="mt-1 font-sans text-[13.5px] text-[#5C6B62]">(illustrative)</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => addPiece(BAG_PATH)}
                className="mt-5 flex h-[3.15rem] w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[#1A3324] font-sans text-[16px] font-medium text-white hover:bg-[#12241A]"
              >
                <ShoppingBag size={16} strokeWidth={1.75} />
                {purchase.addToBag}
              </button>
              <button
                type="button"
                onClick={() => addPiece(CHECKOUT_PATH)}
                className="mt-2 flex h-[3.15rem] w-full cursor-pointer items-center justify-center rounded-[8px] border border-[#D7DACE] bg-white font-sans text-[16px] font-medium text-[#1A3324] hover:bg-[#F7F8F2]"
              >
                {purchase.buyNow}
              </button>

              <div className="mt-4 flex items-center gap-2.5">
                <MapPin size={16} className="shrink-0 text-[#1A3324]" />
                <span className="font-sans text-[14.5px] text-[#1A3324]">
                  {purchase.deliveryLabel}
                </span>
                <form
                  className="ml-auto flex h-11 w-[12.75rem] shrink-0 overflow-hidden rounded-[8px] border border-[#D7DACE] bg-white"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setPinNote("");
                    void fetch(apiBase() + "/catalog/shipping?pin=" + encodeURIComponent(pin))
                      .then((res) => res.json())
                      .then((body) => {
                        if (body.serviceable) setPinNote(`${body.courier} · ${body.eta}`);
                        else if (body.error?.message) setPinNote(body.error.message);
                        else setPinNote("Not serviceable");
                      })
                      .catch(() => setPinNote("Could not check this PIN"));
                  }}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder={purchase.deliveryPlaceholder}
                    aria-label={purchase.deliveryPlaceholder}
                    className="h-full min-w-0 flex-1 bg-white px-3.5 font-sans text-[14px] text-[#1A3324] placeholder:text-[#9AA092] outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Check PIN"
                    className="flex w-11 shrink-0 cursor-pointer items-center justify-center bg-[#1A3324] text-white"
                  >
                    <ArrowRight size={16} strokeWidth={1.75} />
                  </button>
                </form>
              </div>
              {pinNote ? <p className="mt-2 text-right font-sans text-[13px] text-[#5C6B62]">{pinNote}</p> : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
