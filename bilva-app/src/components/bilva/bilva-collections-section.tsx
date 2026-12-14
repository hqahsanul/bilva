"use client";

import Image from "next/image";
import Link from "next/link";

import { HOME_COLLECTIONS } from "@/data/bilva/collections";
import { ArrowUpRight } from "lucide-react";
import styles from "./bilva-collections-section.module.css";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";

import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

export function BilvaCollectionsSection({
  data,
}: {
  data?: BilvaLandingPageProps["collections"];
} = {}) {
  const eyebrow = data?.eyebrow ?? "CURATED WITH INTENTION";
  const title = data?.title ?? "Explore our collections";
  const subtitle =
    data?.subtitle ?? "Precious metals, meaningful treasures, exceptional gifts.";
  const viewAllHref = data?.viewAllHref ?? "/search";
  const viewAllLabel = data?.viewAllLabel ?? "View all collections";
  const cmsTiles = (data?.tiles ?? []).filter((tile) => tile.image && tile.href && tile.title);
  const tiles = cmsTiles.length ? cmsTiles : HOME_COLLECTIONS;

  return (
    <section
      id="explore-collections"
      className="relative w-full bg-[#FAF7F2] pb-6 sm:pb-8 lg:pb-10 overflow-hidden select-none"
    >
      <div className={BILVA_SITE_SHELL_CLASS}>
        <div className="flex flex-col gap-4 mb-5 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            {/* Kicker / Eyebrow */}
            <span className="text-[11px] sm:text-[12px] font-sans font-semibold tracking-[0.22em] text-[#A67C44] uppercase block mb-1.5">
              {eyebrow}
            </span>

            {/* Main Headline */}
            <h2 className="font-serif text-[32px] sm:text-[40px] lg:text-[clamp(40px,3.8vw,54px)] leading-[1.12] tracking-[-0.015em] text-[#0A2D23] font-semibold">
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
              className="inline-flex items-center gap-1.5 text-[14px] sm:text-[15px] font-sans font-medium text-[#0A2D23] hover:text-[#A67C44] transition-colors border-b border-[#A67C44] hover:border-[#A67C44] pb-0.5 group cursor-pointer max-sm:w-full max-sm:justify-between"
            >
              <span>{viewAllLabel}</span>
              <span className="text-[16px] leading-none transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>
        </div>

        <div className={styles["mosaic"]}>
          {tiles.map((item, index) => (
            <Link
              key={item.id}
              href={item.href}
              aria-label={`Explore ${item.title} collection`}
              data-collection={item.id}
              className={`group ${styles["tile"]}`}
            >
              <Image
                src={item.image}
                alt={item.alt}
                fill
                className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                sizes={(index === 0 || index === 4) ? "(min-width: 1024px) 66vw, 100vw" : "(min-width: 640px) 50vw, 100vw"}
              />
              <div className={styles["shade"]} />
              <div className={styles["caption"]}>
                <h3 className="font-serif font-semibold text-white tracking-[-0.01em] leading-tight">
                  {item.title}
                </h3>
                <div className="inline-flex items-center gap-1.5 font-sans text-[13px] lg:text-[clamp(13px,1.22vw,17px)] text-white mt-1">
                  <span>Explore collection</span>
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-white/60 text-white text-[11px] group-hover:border-white group-hover:bg-white group-hover:text-[#0A2D23] transition-all">
                    <ArrowUpRight size={15} strokeWidth={1.6} aria-hidden />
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
