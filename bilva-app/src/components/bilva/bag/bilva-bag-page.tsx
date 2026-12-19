"use client";

import { useEffect, useMemo, useState } from "react";
import {useCatalogSuggestions} from "@/lib/bilva-nav-context";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  ChevronDown,
  Gift,
  Headphones,
  Info,
  Lock,
  Minus,
  Plus,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { BAG_PAGE, type BagLine } from "@/data/bilva/bag";
import { useBilvaBag, type BilvaBagEntry } from "@/lib/bilva-bag-store";
import { isAccountSku, readGiftNote, writeOfferCode, type GiftNote } from "@/lib/bilva-account-commerce";
import { apiBase } from "@/lib/bilva-api-base";
import {
  BilvaBagAttentionCard,
  BilvaEmptyBagState,
  BilvaRatesBanner,
} from "@/components/bilva/use-cases/bilva-use-case-states";
import type { CommerceChromePayload } from "@/lib/bilva-landing-chrome-server";

function formatInr(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}

function toBagLine(entry: BilvaBagEntry): BagLine {
  return {
    id: entry.id,
    title: entry.title,
    meta: entry.subtitle,
    packaging: "Classic case",
    packagingKind: "case",
    unitPrice: entry.unitPrice,
    quantity: entry.quantity,
    href: entry.href,
    imageSrc: entry.image,
    imageAlt: entry.alt,
  };
}

export function BilvaBagPage({ chrome }: { chrome?: CommerceChromePayload | null } = {}) {
  const copy = {
    ...BAG_PAGE,
    ...(chrome?.title ? { title: chrome.title } : {}),
    ...(chrome?.crumbCurrent ? { crumbCurrent: chrome.crumbCurrent } : {}),
    ...(chrome?.continue ? { continue: chrome.continue } : {}),
    ...(chrome?.continueHref ? { continueHref: chrome.continueHref } : {}),
    ...(chrome?.summaryTitle ? { summaryTitle: chrome.summaryTitle } : {}),
    ...(chrome?.checkout ? { checkout: chrome.checkout } : {}),
  };
  const searchParams = useSearchParams();
  const attentionFromUrl = searchParams.get("attention") === "1";
  const {
    items: bagItems,
    ready,
    remove: removeFromBag,
    setQuantity: setBagQuantity,
  } = useBilvaBag();

  const [lines, setLines] = useState<BagLine[]>([]);
  const [attentionDismissed, setAttentionDismissed] = useState(false);

  useEffect(() => {
    if (!ready) return;
    setLines(bagItems.map(toBagLine));
  }, [ready, bagItems]);

  const suggestions = useCatalogSuggestions().filter(p => !bagItems.some(row => row.id === p.sku));
  const extras = suggestions.filter(p => /gift|packaging|case/i.test([p.category,p.title,...(p.tags ?? [])].join(" "))).slice(0,2)
    .map(p => ({...p, id:p.sku, body:p.subtitle}));
  const related = suggestions.filter(p => !extras.some(e => e.id === p.sku)).slice(0,2).map(p => ({...p, id:p.sku, meta:p.subtitle}));
  const showAttention = !attentionDismissed && attentionFromUrl && lines.length > 0;

  const [offers, setOffers] = useState<{ code: string; title: string; detail: string }[]>([]);
  const [coupon, setCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [gift, setGift] = useState<GiftNote | null>(null);
  const pieceCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const itemsTotal = useMemo(
    () => lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
    [lines],
  );
  const hasOrderableSku = bagItems.every((item) => isAccountSku(item.id));
  const payable = Math.max(0, itemsTotal - discount + (gift?.price || 0));

  useEffect(() => {
    setGift(readGiftNote());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch(apiBase() + "/catalog/offers")
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((body: { items?: { code: string; title: string; detail: string }[] }) => {
        if (!cancelled) setOffers(body.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setOffers([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = coupon.trim().toUpperCase();
    if (!code) return;
    setCouponError("");
    try {
      const res = await fetch(apiBase() + "/catalog/offers/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: itemsTotal }),
      });
      const body = (await res.json()) as { discount?: number; error?: { message?: string } };
      if (!res.ok) throw new Error(body.error?.message || "That code could not be applied.");
      setDiscount(body.discount || 0);
      setCoupon(code);
      writeOfferCode(code);
    } catch (err) {
      setDiscount(0);
      writeOfferCode("");
      setCouponError(err instanceof Error ? err.message : "That code could not be applied.");
    }
  }

  function setQuantity(id: string, next: number) {
    setBagQuantity(id, Math.max(1, next));
  }

  return (
    <section className="w-full bg-[#F7F4EE] pb-16">
      <div className={`${BILVA_SITE_SHELL_CLASS} pt-6`}>
        <p className="font-sans text-[13px] font-medium text-[#6A736C]">
          <Link href="/" className="hover:text-[#143028]">
            {copy.crumbHome}
          </Link>
          <span className="mx-2 text-[#C4B8A8]">/</span>
          {copy.crumbCurrent}
        </p>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-[clamp(2.2rem,3.4vw,2.8rem)] font-semibold leading-none text-[#143028]">
              {copy.title}
            </h1>
            <p className="mt-2 font-sans text-[15px] font-medium text-[#5C6B62]">
              {pieceCount === 1 ? "One piece selected." : `${pieceCount} pieces selected.`} Review
              the details before checkout.
            </p>
          </div>
          <Link
            href={copy.continueHref}
            className="inline-flex items-center gap-2 font-sans text-[14.5px] font-semibold text-[#1F6B45] underline underline-offset-4"
          >
            <ArrowLeft size={16} />
            {copy.continue}
          </Link>
        </div>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
          <div>
            {lines.length === 0 ? (
              <BilvaEmptyBagState />
            ) : (
              <>
                {showAttention ? (
                  <h2 className="mb-4 font-serif text-[1.35rem] font-semibold text-[#143028]">
                    Updates in your bag
                  </h2>
                ) : null}
                {showAttention ? (
                  <div className="mb-4">
                    <BilvaBagAttentionCard
                      onReviewTotal={() => {
                        setAttentionDismissed(true);
                      }}
                    />
                  </div>
                ) : null}
                <div className="flex flex-col gap-4">
                  {lines.map((line) => (
                    <article
                      key={line.id}
                      className="grid grid-cols-[92px_minmax(0,1fr)] gap-4 rounded-[16px] border border-[#E7E1D6] bg-white p-3 sm:grid-cols-[112px_minmax(0,1fr)_auto] sm:items-center sm:p-4"
                    >
                      <div className="relative h-[92px] overflow-hidden rounded-[12px] bg-[#F3EEE6] sm:h-[104px]">
                        <Image
                          src={line.imageSrc}
                          alt={line.imageAlt}
                          fill
                          sizes="112px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-serif text-[20px] font-semibold leading-tight text-[#143028]">
                          {line.title}
                        </h2>
                        <p className="mt-1 font-sans text-[13.5px] font-medium text-[#6A736C]">
                          {line.meta}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                          <p className="inline-flex items-center gap-1.5 font-sans text-[13.5px] font-medium text-[#3E4E46]">
                            {line.packagingKind === "gift" ? <Gift size={14} /> : <Box size={14} />}
                            <span>{line.packaging}</span>
                          </p>
                          <Link
                            href={line.href}
                            className="inline-flex h-8 items-center rounded-full border border-[#C9D7CC] bg-[#F3F7F3] px-3 font-sans text-[12.5px] font-semibold text-[#1F6B45] transition-colors hover:border-[#1F6B45] hover:bg-[#E7F0E8]"
                          >
                            Edit details
                          </Link>
                        </div>
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
                        <div className="inline-flex items-center rounded-[8px] border border-[#E4DDD2] bg-white">
                          <button
                            type="button"
                            aria-label={`Decrease ${line.title}`}
                            onClick={() => setQuantity(line.id, line.quantity - 1)}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center text-[#143028]"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="min-w-[1.25rem] text-center font-sans text-[15px] font-semibold">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${line.title}`}
                            onClick={() => setQuantity(line.id, line.quantity + 1)}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center text-[#143028]"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <p className="min-w-[5.5rem] text-right font-serif text-[20px] font-semibold text-[#143028]">
                          {formatInr(line.unitPrice * line.quantity)}
                        </p>
                        <button
                          type="button"
                          aria-label={`Remove ${line.title}`}
                          onClick={() => removeFromBag(line.id)}
                          className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#8A8478]"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[12px] bg-[#E7EFE4] px-4 py-3 font-sans text-[14px] font-medium text-[#143028]">
                  <Info size={16} className="shrink-0" />
                  <span className="font-bold">{copy.pricingTitle}</span>
                  <span className="hidden h-4 w-px bg-[#C5D0BE] sm:block" />
                  <span className="text-[#3E4E46]">{copy.pricingNote}</span>
                </div>

                <div hidden={!extras.length} className="mt-10">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-serif text-[1.85rem] font-semibold text-[#143028]">
                      {copy.extrasTitle}
                    </h2>
                    <span className="rounded-full bg-[#E7EFE4] px-2.5 py-1 font-sans text-[12px] font-semibold text-[#1F6B45]">
                      {copy.extrasEyebrow}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-[14.5px] font-medium text-[#5C6B62]">
                    {copy.extrasIntro}
                  </p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    {extras.map((extra) => (
                      <article
                        key={extra.id}
                        className="overflow-hidden rounded-[16px] border border-[#E7E1D6] bg-white"
                      >
                        <div className="relative h-36">
                          <Image
                            src={extra.imageSrc}
                            alt={extra.imageAlt}
                            fill
                            sizes="280px"
                            className="object-cover"
                          />
                        </div>
                        <div className="p-4">
                          <h3 className="font-serif text-[18px] font-semibold text-[#143028]">
                            {extra.title}
                          </h3>
                          <p className="mt-1 font-sans text-[13.5px] font-medium leading-snug text-[#5C6B62]">
                            {extra.body}
                          </p>
                          <Link
                            href={extra.href}
                            className="mt-3 inline-flex items-center gap-1 rounded-full border border-[#1A3324] px-3.5 py-1.5 font-sans text-[13.5px] font-semibold text-[#143028]"
                          >
                            {copy.extrasAction} <Plus size={13} />
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {lines.length > 0 ? (
            <aside className="rounded-[18px] bg-[#E7EFE4] p-5 sm:p-6 lg:sticky lg:top-6">
              <h2 className="font-serif text-[1.65rem] font-semibold text-[#143028]">
                {copy.summaryTitle}
              </h2>
              <div className="mt-4 space-y-2.5 font-sans text-[14.5px] font-medium text-[#3E4E46]">
                <div className="flex justify-between">
                  <span>
                    {copy.itemsLabel} ({pieceCount})
                  </span>
                  <span className="font-semibold text-[#143028]">{formatInr(itemsTotal)}</span>
                </div>
                {gift ? (
                  <div className="flex justify-between">
                    <span>Gift presentation · {gift.presentation}</span>
                    <span className="font-semibold text-[#143028]">{formatInr(gift.price)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span>{copy.deliveryLabel}</span>
                  <span>{copy.deliveryValue}</span>
                </div>
                <div className="flex justify-between">
                  <span>{copy.taxesLabel}</span>
                  <span>{copy.taxesValue}</span>
                </div>
              </div>

              <div className="mt-4">
                <BilvaRatesBanner />
              </div>

              <form onSubmit={(e) => void applyCoupon(e)} className="mt-4">
                <p className="font-sans text-[14px] font-semibold text-[#143028]">{copy.codeTitle}</p>
                <div className="mt-2 flex gap-2">
                  <input
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                    placeholder={copy.codePlaceholder}
                    aria-label={copy.codePlaceholder}
                    className="h-11 min-w-0 flex-1 rounded-[8px] border border-[#C5C9B4] bg-white px-3 font-sans text-[14px] text-[#1A3324] outline-none"
                  />
                  <button
                    type="submit"
                    className="h-11 shrink-0 rounded-[8px] bg-[#1A3324] px-4 font-sans text-[14px] font-semibold text-white"
                  >
                    {copy.codeAction}
                  </button>
                </div>
                {couponError ? (
                  <p className="mt-2 font-sans text-[12.5px] font-medium text-[#8A3B2A]">{couponError}</p>
                ) : null}
                {discount > 0 ? (
                  <p className="mt-2 flex justify-between font-sans text-[14px] font-medium text-[#1F6B45]">
                    <span>Offer {coupon}</span>
                    <span>−{formatInr(discount)}</span>
                  </p>
                ) : null}
                <p className="mt-3 font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#5C6B62]">
                  {copy.offersLabel}
                </p>
                {offers.length ? (
                  <ul className="mt-2 space-y-1.5">
                    {offers.map((offer) => (
                      <li key={offer.code} className="font-sans text-[13.5px] font-medium text-[#3E4E46]">
                        <span className="font-semibold text-[#143028]">{offer.title}</span>
                        {offer.detail ? ` · ${offer.detail}` : ""} · {offer.code}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 font-sans text-[12.5px] font-medium text-[#5C6B62]">{copy.offersNote}</p>
                )}
              </form>
              <p className="mt-4 text-sm">Active product discounts are included in the price.</p>
              <div className="mt-5 border-t border-[#D5DECE] pt-4">
                <div className="flex items-end justify-between">
                  <p className="font-sans text-[15px] font-bold text-[#143028]">
                    {copy.estimateLabel}
                  </p>
                  <p className="font-serif text-[1.7rem] font-semibold text-[#143028]">
                    {formatInr(payable)}
                  </p>
                </div>
                <p className="mt-1 font-sans text-[12.5px] font-medium text-[#5C6B62]">
                  {copy.estimateNote}
                </p>
                {showAttention ? (
                  <p className="mt-4 rounded-[10px] border border-[#e8d4b0] bg-[#faf3e8] px-3 py-2 text-center font-sans text-[12.5px] font-medium text-[#4a4035]">
                    Review updated totals before you continue to checkout.
                  </p>
                ) : null}
                {!hasOrderableSku && lines.length > 0 ? (
                  <p className="mt-3 rounded-[10px] border border-[#e8d4b0] bg-[#faf3e8] px-3 py-2 text-center font-sans text-[12.5px] font-medium text-[#4a4035]">
                    Remove sample pieces and add a catalog product before checkout.
                  </p>
                ) : null}
                <Link
                  href="/checkout"
                  aria-disabled={showAttention || !hasOrderableSku}
                  className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#1A3324] font-sans text-[15.5px] font-semibold text-white ${
                    showAttention || !hasOrderableSku
                      ? "pointer-events-none opacity-45"
                      : "cursor-pointer"
                  }`}
                >
                  {copy.checkout}
                  <ArrowRight size={16} />
                </Link>
                <p className="mt-2 flex items-center justify-center gap-1.5 font-sans text-[13px] font-medium text-[#3E4E46]">
                  <Lock size={13} />
                  {copy.secure}
                </p>
                <p className="text-center font-sans text-[12px] font-medium text-[#6A736C]">
                  {copy.secureNote}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-4 border-t border-[#D5DECE] pt-3 font-sans text-[13px] font-semibold text-[#1F6B45]">
                <span className="inline-flex items-center gap-1.5">
                  <Truck size={14} /> {copy.shipping}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Headphones size={14} /> {copy.assistance}
                </span>
              </div>
            </aside>
          ) : null}
        </div>

        {lines.length > 0 ? (
          <div hidden={!related.length} className="mt-12">
            <h2 className="font-serif text-[1.85rem] font-semibold text-[#143028]">
              {copy.alsoTitle}
            </h2>
            <p className="mt-1 font-sans text-[14.5px] font-medium text-[#5C6B62]">
              {copy.alsoIntro}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:max-w-[46rem]">
              {related.map((item) => (
                <article
                  key={item.id}
                  className="grid grid-cols-[108px_minmax(0,1fr)] overflow-hidden rounded-[16px] border border-[#E7E1D6] bg-white"
                >
                  <div className="relative min-h-[108px]">
                    <Image
                      src={item.imageSrc}
                      alt={item.imageAlt}
                      fill
                      sizes="108px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-col justify-center p-4">
                    <h3 className="font-serif text-[18px] font-semibold text-[#143028]">
                      {item.title}
                    </h3>
                    <p className="mt-1 font-sans text-[13.5px] font-medium leading-snug text-[#5C6B62]">
                      {item.meta}
                    </p>
                    <Link
                      href={item.href}
                      className="mt-3 inline-flex w-fit items-center gap-1 rounded-full border border-[#1A3324] px-3.5 py-1.5 font-sans text-[13.5px] font-semibold text-[#143028]"
                    >
                      {copy.alsoAction} <ArrowRight size={13} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
