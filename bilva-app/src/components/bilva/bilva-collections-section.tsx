"use client";

import Image from "next/image";
import Link from "next/link";

import { useBilvaGlobalCms } from "@/lib/bilva-nav-context";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";

import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

export function BilvaCollectionsSection({
  data,
}: {
  data?: BilvaLandingPageProps["collections"];
} = {}) {
  const collections = useBilvaGlobalCms().categories.flatMap(c =>
    !c.parentId && c.image ? [{ id: c.pub_id, title: c.name, alt: c.name, image: c.image, href: c.href }] : []
  );
  if (!collections.length) return null;
  const eyebrow = data?.eyebrow ?? "CURATED WITH INTENTION";
  const title = data?.title ?? "Explore our collections";
  const subtitle =
    data?.subtitle ?? "Precious metals, meaningful treasures, exceptional gifts.";
  const viewAllHref = "/search";
  const viewAllLabel = data?.viewAllLabel ?? "View all collections";

  return (
    <section
      id="explore-collections"
      className="relative w-full bg-[#FAF7F2] pb-6 sm:pb-8 lg:pb-10 overflow-hidden select-none"
    >
      <div className={BILVA_SITE_SHELL_CLASS}>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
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
