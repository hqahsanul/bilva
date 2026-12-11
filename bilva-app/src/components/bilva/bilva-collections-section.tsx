"use client";

import Image from "next/image";
import Link from "next/link";

import { HOME_COLLECTIONS, type CollectionTile } from "@/data/bilva/collections";
import { GOLD_COINS_AND_BARS_PATH } from "@/lib/bilva-collection-routes";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";

import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

/** CMS tiles are primary; static layout fields fill gaps when CRM omits grid classes. */
function resolveCollectionTiles(
  cmsTiles?: CollectionTile[] | null,
): CollectionTile[] {
  if (!cmsTiles?.length) return [...HOME_COLLECTIONS];
  const layoutById = new Map(HOME_COLLECTIONS.map((tile) => [tile.id, tile]));
  return cmsTiles.map((cms) => {
    const base = layoutById.get(cms.id);
    return {
      ...cms,
      desktopCol: cms.desktopCol || base?.desktopCol || "",
      desktopRow: cms.desktopRow || base?.desktopRow || "",
      image: cms.image || base?.image || "",
      titleSize: cms.titleSize || base?.titleSize || "text-[20px] sm:text-[24px] lg:text-[26px]",
    };
  });
}

export function BilvaCollectionsSection({
  data,
}: {
  data?: BilvaLandingPageProps["collections"];
} = {}) {
  const collections = resolveCollectionTiles(data?.tiles as CollectionTile[] | undefined);
  const eyebrow = data?.eyebrow ?? "CURATED WITH INTENTION";
  const title = data?.title ?? "Explore our collections";
  const subtitle =
    data?.subtitle ?? "Precious metals, meaningful treasures, exceptional gifts.";
  const viewAllHref = data?.viewAllHref ?? GOLD_COINS_AND_BARS_PATH;
  const viewAllLabel = data?.viewAllLabel ?? "View all collections";

  return (
    <section
      id="explore-collections"
      className="relative w-full bg-[#FAF7F2] pb-6 sm:pb-8 lg:pb-10 overflow-hidden select-none"
    >
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/* ===================================================================== */}
        {/* SECTION HEADER                                                        */}
        {/* ===================================================================== */}
        <div className="flex flex-col gap-4 mb-7 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {/* Kicker / Eyebrow */}
            <span className="text-[11px] sm:text-[12px] font-sans font-semibold tracking-[0.22em] text-[#A67C44] uppercase block mb-1.5">
              {eyebrow}
            </span>

            {/* Main Headline */}
            <h2 className="font-serif text-[32px] sm:text-[40px] lg:text-[46px] leading-[1.12] tracking-[-0.015em] text-[#0A2D23] font-semibold">
              {title}
            </h2>

            {/* Subhead */}
            <p className="font-sans text-[14px] sm:text-[15.5px] text-[#425E53] font-normal mt-1">
              {subtitle}
            </p>
          </div>

          {/* Right Action: View all collections */}
          <div className="shrink-0 pb-1 w-full sm:w-auto">
            <Link
              href={viewAllHref}
              className="inline-flex items-center gap-1.5 text-[14px] sm:text-[15px] font-sans font-medium text-[#0A2D23] hover:text-[#A67C44] transition-colors border-b border-[#0A2D23] hover:border-[#A67C44] pb-0.5 group cursor-pointer max-sm:w-full max-sm:justify-between"
            >
              <span>{viewAllLabel}</span>
              <span className="text-[16px] leading-none transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* 1. BENTO GRID: DESKTOP MOSAIC (>= 1024px)                             */}
        {/* ===================================================================== */}
        <div
          className="hidden lg:grid w-full gap-2.5 xl:gap-3 aspect-[1200/680]"
          style={{
            gridTemplateColumns: "411fr 208fr 82fr 227fr",
            gridTemplateRows: "212fr 187fr 173fr",
          }}
        >
          {collections.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              aria-label={`Explore ${item.title} collection`}
              className={`group relative block w-full h-full overflow-hidden rounded-[2px] bg-[#0A2D23] ${item.desktopCol} ${item.desktopRow} cursor-pointer shadow-xs hover:shadow-xl transition-shadow duration-300`}
            >
              {/* Background Clean Master Jewelry Photography */}
              <Image
                src={item.image}
                alt={item.alt}
                fill
                className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                sizes="(max-width: 1280px) 50vw, 33vw"
                priority={item.id === "gold-coins-and-bars"}
              />

              {/* Gradient Scrim for Contrast */}
              <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#02281F] via-[#02281F]/75 to-transparent pointer-events-none" />

              {/* Fine Border Ring */}
              <div className="absolute inset-0 ring-1 ring-inset ring-black/10 pointer-events-none" />

              {/* Live HTML Content & Typography */}
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 z-10 flex flex-col justify-end">
                <h3
                  className={`font-serif font-semibold text-white tracking-[-0.01em] leading-tight drop-shadow-xs ${item.titleSize}`}
                >
                  {item.title}
                </h3>

                <div className="inline-flex items-center gap-1.5 font-sans text-[12.5px] sm:text-[13.5px] text-white/90 group-hover:text-white mt-1.5 transition-colors">
                  <span>Explore collection</span>
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                    ↗
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* ===================================================================== */}
        {/* 2. TABLET ADAPTIVE GRID (640px to 1023px)                             */}
        {/* ===================================================================== */}
        <div className="hidden sm:grid lg:hidden grid-cols-2 gap-4">
          {/* Card 1: Gold coins & bars */}
          <Link
            href={collections[0].href}
            aria-label={`Explore ${collections[0].title} collection`}
            className="group relative block w-full aspect-[4/3.5] overflow-hidden rounded-[2px] bg-[#0A2D23] cursor-pointer shadow-xs hover:shadow-lg"
          >
            <Image
              src={collections[0].image}
              alt={collections[0].alt}
              fill
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              sizes="50vw"
            />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#02281F] via-[#02281F]/75 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-5 z-10 flex flex-col justify-end">
              <h3 className="font-serif text-[24px] font-semibold text-white tracking-[-0.01em] leading-tight">
                {collections[0].title}
              </h3>
              <div className="inline-flex items-center gap-1.5 font-sans text-[13px] text-white/90 group-hover:text-white mt-1.5">
                <span>Explore collection</span>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                  ↗
                </span>
              </div>
            </div>
          </Link>

          {/* Card 2: Silver coins & bars */}
          <Link
            href={collections[1].href}
            aria-label={`Explore ${collections[1].title} collection`}
            className="group relative block w-full aspect-[4/3.5] overflow-hidden rounded-[2px] bg-[#0A2D23] cursor-pointer shadow-xs hover:shadow-lg"
          >
            <Image
              src={collections[1].image}
              alt={collections[1].alt}
              fill
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              sizes="50vw"
            />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#02281F] via-[#02281F]/75 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-5 z-10 flex flex-col justify-end">
              <h3 className="font-serif text-[22px] font-semibold text-white tracking-[-0.01em] leading-tight">
                {collections[1].title}
              </h3>
              <div className="inline-flex items-center gap-1.5 font-sans text-[13px] text-white/90 group-hover:text-white mt-1.5">
                <span>Explore collection</span>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                  ↗
                </span>
              </div>
            </div>
          </Link>

          {/* Card 3: Rudraksh */}
          <Link
            href={collections[2].href}
            aria-label={`Explore ${collections[2].title} collection`}
            className="group relative block w-full aspect-[4/3] overflow-hidden rounded-[2px] bg-[#0A2D23] cursor-pointer shadow-xs hover:shadow-lg"
          >
            <Image
              src={collections[2].image}
              alt={collections[2].alt}
              fill
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              sizes="50vw"
            />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#02281F] via-[#02281F]/75 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-4 z-10 flex flex-col justify-end">
              <h3 className="font-serif text-[20px] font-semibold text-white tracking-[-0.01em] leading-tight">
                {collections[2].title}
              </h3>
              <div className="inline-flex items-center gap-1.5 font-sans text-[12.5px] text-white/90 group-hover:text-white mt-1">
                <span>Explore collection</span>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                  ↗
                </span>
              </div>
            </div>
          </Link>

          {/* Card 4: Gemstones */}
          <Link
            href={collections[3].href}
            aria-label={`Explore ${collections[3].title} collection`}
            className="group relative block w-full aspect-[4/3] overflow-hidden rounded-[2px] bg-[#0A2D23] cursor-pointer shadow-xs hover:shadow-lg"
          >
            <Image
              src={collections[3].image}
              alt={collections[3].alt}
              fill
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              sizes="50vw"
            />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#02281F] via-[#02281F]/75 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-4 z-10 flex flex-col justify-end">
              <h3 className="font-serif text-[20px] font-semibold text-white tracking-[-0.01em] leading-tight">
                {collections[3].title}
              </h3>
              <div className="inline-flex items-center gap-1.5 font-sans text-[12.5px] text-white/90 group-hover:text-white mt-1">
                <span>Explore collection</span>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                  ↗
                </span>
              </div>
            </div>
          </Link>

          {/* Card 5: Corporate gifting (swapped into tall/right slot; full width on tablet) */}
          <Link
            href={collections[4].href}
            aria-label={`Explore ${collections[4].title} collection`}
            className="col-span-2 group relative block w-full aspect-[16/7] overflow-hidden rounded-[2px] bg-[#0A2D23] cursor-pointer shadow-xs hover:shadow-lg"
          >
            <Image
              src={collections[4].image}
              alt={collections[4].alt}
              fill
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              sizes="100vw"
            />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#02281F] via-[#02281F]/75 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-5 z-10 flex flex-col justify-end">
              <h3 className="font-serif text-[24px] font-semibold text-white tracking-[-0.01em] leading-tight">
                {collections[4].title}
              </h3>
              <div className="inline-flex items-center gap-1.5 font-sans text-[13px] text-white/90 group-hover:text-white mt-1.5">
                <span>Explore collection</span>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                  ↗
                </span>
              </div>
            </div>
          </Link>

          {/* Card 6: Premium gifting (swapped into bottom banner slot) */}
          <Link
            href={collections[5].href}
            aria-label={`Explore ${collections[5].title} collection`}
            className="col-span-2 group relative block w-full aspect-[16/7.5] overflow-hidden rounded-[2px] bg-[#0A2D23] cursor-pointer shadow-xs hover:shadow-lg"
          >
            <Image
              src={collections[5].image}
              alt={collections[5].alt}
              fill
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              sizes="100vw"
            />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#02281F] via-[#02281F]/75 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 p-5 z-10 flex flex-col justify-end">
              <h3 className="font-serif text-[24px] font-semibold text-white tracking-[-0.01em] leading-tight">
                {collections[5].title}
              </h3>
              <div className="inline-flex items-center gap-1.5 font-sans text-[13px] text-white/90 group-hover:text-white mt-1.5">
                <span>Explore collection</span>
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                  ↗
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* ===================================================================== */}
        {/* 3. MOBILE ADAPTIVE STACK (< 640px)                                    */}
        {/* ===================================================================== */}
        <div className="grid sm:hidden grid-cols-1 gap-4">
          {collections.map((item) => (
            <Link
              key={`mobile-${item.id}`}
              href={item.href}
              aria-label={`Explore ${item.title} collection`}
              className="group relative block w-full aspect-[16/10] overflow-hidden rounded-[2px] bg-[#0A2D23] cursor-pointer shadow-xs hover:shadow-md"
            >
              <Image
                src={item.image}
                alt={item.alt}
                fill
                className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                sizes="100vw"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#02281F] via-[#02281F]/80 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 p-4 z-10 flex flex-col justify-end">
                <h3 className="font-serif text-[22px] font-semibold text-white tracking-[-0.01em] leading-tight">
                  {item.title}
                </h3>
                <div className="inline-flex items-center gap-1.5 font-sans text-[12.5px] text-white/90 group-hover:text-white mt-1.5">
                  <span>Explore collection</span>
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                    ↗
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
