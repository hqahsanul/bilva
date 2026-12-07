"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaMetalBrowseWay } from "@/components/bilva/gold-collection/bilva-gold-browse-way";
import { BilvaMetalDiscoverSection } from "@/components/bilva/gold-collection/bilva-gold-discover-section";
import { BilvaMetalAssuranceBand } from "@/components/bilva/gold-collection/bilva-gold-assurance-band";
import { MetalCollectionPageShell } from "@/components/bilva/gold-collection/metal-collection-page-shell";
import {
  BEST_SELLERS_BROWSE,
  BEST_SELLERS_CATALOGUE_PRODUCTS,
  BEST_SELLERS_HERO,
} from "@/data/bilva/best-sellers";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";
import { mergeHeroChrome, shelfProductsToGoldCollection } from "@/lib/bilva-list-page-chrome";

export function BilvaBestSellersPage({
  chrome,
  shelf,
  nav,
  footer,
}: BilvaCatalogPageProps = {}) {
  const hero = mergeHeroChrome(BEST_SELLERS_HERO, chrome);
  const catalogueProducts =
    shelfProductsToGoldCollection(shelf?.products) ?? BEST_SELLERS_CATALOGUE_PRODUCTS;

  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <MetalCollectionPageShell>
        <section className="relative w-full bg-[#FAF7F2]">
          <div className="grid w-full items-stretch lg:grid-cols-[minmax(0,44%)_minmax(0,1fr)]">
            <div className="relative z-[1] pb-10 pt-6 lg:pb-14 lg:pt-10">
              <nav className="font-sans text-[12px] text-[#8A9590]" aria-label="Breadcrumb">
                <Link href="/" className="hover:text-[#0B6B5C]">
                  Home
                </Link>
                <span className="mx-1.5">/</span>
                <span className="font-medium text-[#0B6B5C]">{hero.breadcrumbCurrent}</span>
              </nav>

              <p className="mt-8 flex items-center gap-3 font-serif text-[11px] font-bold uppercase tracking-[0.2em] text-[#B07A24] sm:mt-10">
                {hero.eyebrow}
                <span className="h-px w-12 bg-[#D4B87A] sm:w-16" aria-hidden />
              </p>

              <h1 className="mt-3 font-serif text-[clamp(2.125rem,4.9vw,3.125rem)] font-medium leading-[1.08] tracking-[-0.01em] text-[#0A2D23]">
                {hero.title}
              </h1>
              <p className="mt-3 max-w-lg font-sans text-[14px] leading-[1.5] text-[#4B5754]">
                {hero.description}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4 sm:gap-8">
                <Link
                  href="#collection"
                  className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#0B6B5C] px-5 font-sans text-[13px] font-medium text-white transition-colors hover:bg-[#095548]"
                >
                  {hero.primaryCta}
                  <ArrowRight size={16} strokeWidth={2} aria-hidden />
                </Link>
                <Link
                  href="#collection"
                  className="inline-flex items-center gap-2 font-sans text-[13px] font-medium text-[#0B6B5C] hover:underline"
                >
                  {hero.secondaryCta}
                  <ArrowRight size={15} strokeWidth={2} aria-hidden />
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap font-serif text-[12px] font-medium text-[#1F4A3F]">
                {hero.trustLabels.map((label, index) => (
                  <span
                    key={label}
                    className={
                      index === 0
                        ? undefined
                        : "ml-5 border-l border-[#D4B87A] pl-5 sm:ml-6 sm:pl-6"
                    }
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative mx-[-1rem] min-h-[13.75rem] overflow-hidden sm:mx-[-2rem] sm:min-h-[17.5rem] lg:mx-0 lg:mr-[-3rem] lg:min-h-[25.625rem]">
              <Image
                src={hero.heroImageSrc}
                alt={hero.heroImageAlt}
                fill
                priority
                className="object-cover object-[55%_40%]"
                sizes="(max-width: 1024px) 100vw, 56vw"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FAF7F2] via-[#FAF7F2]/90 to-transparent lg:via-[#FAF7F2]/55"
                aria-hidden
              />
            </div>
          </div>
        </section>

        <BilvaMetalBrowseWay config={BEST_SELLERS_BROWSE} />
      </MetalCollectionPageShell>

      <BilvaMetalDiscoverSection presetKey="best-sellers" products={catalogueProducts} />
      <BilvaMetalAssuranceBand variant="gold" />
      <BilvaFooter showPreFooterCta data={footer ?? undefined} />
    </main>
  );
}
