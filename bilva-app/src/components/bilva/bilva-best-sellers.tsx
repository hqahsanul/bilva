"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Heart } from "lucide-react";

import {
  BEST_SELLER_PRODUCTS,
  BEST_SELLERS_CATALOGUE_PRODUCTS,
  type BestSellerProduct,
} from "@/data/bilva/best-sellers";
import { BEST_SELLERS_PATH } from "@/lib/bilva-collection-routes";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import { useBilvaToast } from "@/lib/bilva-toast";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";

import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

/** Homepage strip: featured four first, then more catalogue items so arrows can scroll. */
function buildDefaultBestSellerProducts(): BestSellerProduct[] {
  const featured = [...BEST_SELLER_PRODUCTS];
  const featuredIds = new Set(featured.map((p) => p.id));
  const extras = BEST_SELLERS_CATALOGUE_PRODUCTS.filter((p) => !featuredIds.has(p.id))
    .slice(0, 4)
    .map(
      (p): BestSellerProduct => ({
        id: p.id,
        title: p.title,
        subtitle: p.subtitle,
        price: p.price,
        numericPrice: Number(p.price.replace(/[₹,]/g, "")) || 0,
        imageSrc: p.image,
        imageAlt: p.alt,
        href: p.href,
      }),
    );
  return [...featured, ...extras];
}

export function BilvaBestSellers({
  data,
}: {
  data?: BilvaLandingPageProps["bestSellers"];
} = {}) {
  // `products` present (even []) means CMS shelf — do not swap in mock catalogue.
  const products =
    data?.products !== undefined
      ? data.products
      : buildDefaultBestSellerProducts();
  const eyebrow = data?.eyebrow ?? "CUSTOMER FAVOURITES";
  const title = data?.title ?? "Best Sellers";
  const subtitle = data?.subtitle ?? "Treasured choices from our retail collections.";
  const viewAllHref = data?.viewAllHref ?? BEST_SELLERS_PATH;
  const viewAllLabel = data?.viewAllLabel ?? "View all best sellers";
  const [activeSlide, setActiveSlide] = useState(0);
  // Hooks below must run unconditionally — empty CMS shelf renders null after hooks.
  const { has: isWishlisted, toggle: toggleWishlistItem } = useBilvaWishlist();
  const { add: addToBag, has: isInBag, remove: removeFromBag } = useBilvaBag();
  const { show: showToast } = useBilvaToast();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleAddToBag = (item: (typeof products)[number]) => {
    if (isInBag(item.id)) {
      showToast(`Already in bag · ${item.title}`, {
        action: {
          label: "Remove",
          onClick: () => {
            removeFromBag(item.id);
            showToast(`Removed from bag · ${item.title}`);
          },
        },
      });
      return;
    }
    addToBag({
      id: item.id,
      title: item.title,
      subtitle: item.subtitle,
      href: item.href,
      image: item.imageSrc,
      alt: item.imageAlt,
      price: item.price,
      unitPrice: item.numericPrice,
    });
    showToast(`Added to bag · ${item.title}`);
  };

  const getCards = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return [] as HTMLElement[];
    return Array.from(container.querySelectorAll<HTMLElement>("[data-bestseller-card]"));
  }, []);

  const scrollToIndex = useCallback(
    (index: number) => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const cards = getCards();
      const clamped = Math.min(products.length - 1, Math.max(0, index));
      const card = cards[clamped];
      if (!card) return;

      // offsetLeft is relative to this positioned scroll container
      container.scrollTo({ left: card.offsetLeft, behavior: "smooth" });
      setActiveSlide(clamped);
    },
    [getCards],
  );

  const scrollPrev = () => {
    const next = (activeSlide - 1 + products.length) % products.length;
    scrollToIndex(next);
  };

  const scrollNext = () => {
    const next = (activeSlide + 1) % products.length;
    scrollToIndex(next);
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const syncActiveFromScroll = () => {
      const cards = getCards();
      if (!cards.length) return;

      const scrollLeft = container.scrollLeft;
      let closest = 0;
      let closestDist = Number.POSITIVE_INFINITY;
      cards.forEach((card, index) => {
        const dist = Math.abs(card.offsetLeft - scrollLeft);
        if (dist < closestDist) {
          closestDist = dist;
          closest = index;
        }
      });
      setActiveSlide(closest);
    };

    container.addEventListener("scroll", syncActiveFromScroll, { passive: true });
    return () => container.removeEventListener("scroll", syncActiveFromScroll);
  }, [getCards]);

  if (!products.length) return null;

  return (
    <section
      id="best-sellers"
      className="w-full bg-[#FAF7F2] pt-2 sm:pt-4 pb-6 sm:pb-8"
      aria-labelledby="best-sellers-heading"
    >
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/* ===================================================================== */}
        {/* SECTION HEADER                                                        */}
        {/* ===================================================================== */}
        <div className="mb-8 sm:mb-10">
          {/* Eyebrow with gold divider line */}
          <div className="flex items-center gap-3 mb-2">
            <span className="text-[11px] sm:text-[12px] font-sans font-semibold tracking-[0.22em] text-[#A67C44] uppercase">
              {eyebrow}
            </span>
            <span className="w-10 sm:w-12 h-[1px] bg-[#C5A059]/70" />
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3 sm:block">
                <h2
                  id="best-sellers-heading"
                  className="font-serif text-[34px] sm:text-[42px] lg:text-[46px] leading-[1.1] tracking-[-0.015em] text-[#0A2D23] font-semibold"
                >
                  {title}
                </h2>

                {/* Mobile: arrows beside title (aligned to headline) */}
                <div className="flex shrink-0 items-center gap-2 pt-1 sm:hidden">
                  <button
                    type="button"
                    onClick={scrollPrev}
                    aria-label="Previous best sellers"
                    className="h-9 w-9 rounded-full border border-[#C5B8A5] text-[#0A2D23] flex items-center justify-center active:scale-95 cursor-pointer"
                  >
                    <ArrowLeft size={15} strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={scrollNext}
                    aria-label="Next best sellers"
                    className="h-9 w-9 rounded-full border border-[#C5B8A5] text-[#0A2D23] flex items-center justify-center active:scale-95 cursor-pointer"
                  >
                    <ArrowRight size={15} strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              <p className="font-sans text-[14.5px] sm:text-[16px] text-[#425E53] font-normal mt-1.5">
                {subtitle}
              </p>

              {/* Mobile-only view-all (desktop uses the right-side link) */}
              <Link
                href={viewAllHref}
                className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-sans font-medium text-[#0A2D23] hover:text-[#A67C44] transition-colors border-b border-[#0A2D23] hover:border-[#A67C44] pb-0.5 group cursor-pointer sm:hidden"
              >
                <span>{viewAllLabel}</span>
                <span className="text-[15px] leading-none transition-transform group-hover:translate-x-1">
                  →
                </span>
              </Link>
            </div>

            {/* Tablet/desktop: view-all + arrows */}
            <div className="hidden sm:flex items-center gap-6 shrink-0 pb-1">
              <Link
                href={viewAllHref}
                className="text-[14.5px] font-sans font-medium text-[#0A2D23] hover:text-[#A67C44] transition-colors border-b border-[#0A2D23] hover:border-[#A67C44] pb-0.5 group cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>{viewAllLabel}</span>
                <span className="text-[15px] leading-none transition-transform group-hover:translate-x-1">
                  →
                </span>
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={scrollPrev}
                  aria-label="Previous best sellers"
                  className="h-9 w-9 rounded-full border border-[#C5B8A5] hover:border-[#0A2D23] text-[#0A2D23] hover:bg-[#0A2D23] hover:text-white flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95"
                >
                  <ArrowLeft size={15} strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={scrollNext}
                  aria-label="Next best sellers"
                  className="h-9 w-9 rounded-full border border-[#C5B8A5] hover:border-[#0A2D23] text-[#0A2D23] hover:bg-[#0A2D23] hover:text-white flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95"
                >
                  <ArrowRight size={15} strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* PRODUCT CARDS CAROUSEL                                                */}
        {/* ===================================================================== */}
        <div
          ref={scrollContainerRef}
          className="relative flex gap-4 overflow-x-auto overscroll-x-contain snap-x snap-mandatory pb-2 scrollbar-none select-none touch-pan-x sm:gap-5 lg:gap-6"
        >
          {products.map((item, idx) => {
            const saved = isWishlisted(item.id);
            const isAdded = isInBag(item.id);

            return (
              <div
                key={item.id}
                data-bestseller-card
                className="group flex w-full min-w-full max-w-full shrink-0 snap-start flex-[0_0_100%] flex-col bg-[#FAF8F5] rounded-[8px] border border-[#E7DFD3] hover:border-[#C5A059]/80 shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] transition-all duration-300 overflow-hidden select-text sm:min-w-0 sm:max-w-none sm:flex-[0_0_calc((100%-1.25rem)/2)] lg:flex-[0_0_calc((100%-4.5rem)/4)]"
              >
                {/* 1. TOP PHOTO CONTAINER */}
                <div className="relative w-full aspect-[238/200] overflow-hidden bg-[#EAE2D5]">
                  <Image
                    src={item.imageSrc}
                    alt={item.imageAlt}
                    fill
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    priority={idx < 2}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      toggleWishlistItem({
                        id: item.id,
                        title: item.title,
                        subtitle: item.subtitle,
                        href: item.href,
                        image: item.imageSrc,
                        alt: item.imageAlt,
                        price: item.price,
                      })
                    }
                    aria-pressed={saved}
                    aria-label={`${saved ? "Remove from" : "Add to"} wishlist: ${item.title}`}
                    className="absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                  >
                    <Heart
                      size={18}
                      className={`transition-colors duration-200 ${
                        saved
                          ? "fill-[#D94F4F] text-[#D94F4F]"
                          : "text-[#2B4036]/80 hover:text-[#0A2D23] drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]"
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>
                </div>

                {/* 2. CARD CONTENT CONTAINER */}
                <div className="flex flex-col flex-1 px-4 pb-3.5 pt-3.5 sm:px-4.5 sm:pb-4 sm:pt-4 justify-between">
                  <div>
                    {/* Title */}
                    <h3 className="font-serif text-[18px] sm:text-[20px] text-[#0A2D23] font-semibold leading-snug group-hover:text-[#8D6B30] transition-colors">
                      {item.title}
                    </h3>

                    {/* Specifications */}
                    <p className="font-sans text-[13px] sm:text-[13.5px] text-[#4F675D] font-normal mt-0.5 mb-2">
                      {item.subtitle}
                    </p>

                    {/* Price */}
                    <div className="font-sans text-[21px] sm:text-[22px] font-bold text-[#0A2D23] tracking-tight">
                      {item.price}
                    </div>
                  </div>

                  {/* Actions: Add to bag + View details */}
                  <div className="mt-3.5 space-y-1.5">
                    {/* Add to bag Button */}
                    <button
                      type="button"
                      onClick={() => handleAddToBag(item)}
                      aria-disabled={isAdded}
                      className={`w-full py-2 sm:py-2.5 px-4 rounded-[6px] text-[13.5px] sm:text-[14px] font-sans font-medium tracking-[0.02em] transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 active:scale-[0.99] shadow-xs ${
                        isAdded
                          ? "bg-[#1E5D48] text-white"
                          : "bg-[#064E3B] hover:bg-[#033629] text-white hover:shadow-md"
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <span className="text-[15px]">✓</span>
                          <span>Already added</span>
                        </>
                      ) : (
                        <span>Add to bag</span>
                      )}
                    </button>

                    {/* View details Link */}
                    <div className="text-center">
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-1 text-[13px] font-sans font-medium text-[#0A2D23] hover:text-[#A67C44] underline hover:no-underline transition-colors pb-0.5"
                      >
                        <span>View details</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-end gap-4 sm:mt-7">
          <div className="flex items-center gap-1.5">
            {products.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => scrollToIndex(i)}
                className={`h-[2px] w-7 cursor-pointer transition-colors duration-200 sm:w-8 ${
                  i === activeSlide ? "bg-[#0A2D23]" : "bg-[#D8CFC2]"
                }`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>

          <span className="font-sans text-[12px] font-medium tracking-wider text-[#0A2D23] sm:text-[12.5px]">
            {String(activeSlide + 1).padStart(2, "0")} /{" "}
            {String(products.length).padStart(2, "0")}
          </span>
        </div>
      </div>
    </section>
  );
}
