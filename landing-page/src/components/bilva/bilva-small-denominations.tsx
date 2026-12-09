"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { cn } from "@/lib/utils";
import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";
import {
  GOLD_COINS_AND_BARS_PATH,
  SILVER_COINS_AND_BARS_PATH,
} from "@/lib/bilva-collection-routes";

type WeightOption = "0.5 g" | "1 g" | "2 g" | "5 g";
type MetalOption = "gold" | "silver";

function MetalIcon({ metal }: { metal: MetalOption }) {
  const fills =
    metal === "gold"
      ? { base: "#D4AF37", top: "#F5DF88", stroke: "#A67C1E" }
      : { base: "#B0B8B5", top: "#E2E7E5", stroke: "#7A8582" };
  return (
    <span className="flex h-3 w-4 items-center justify-center" aria-hidden>
      <svg viewBox="0 0 20 14" fill="none" className="h-full w-full">
        <path
          d="M2 12L5 4H15L18 12H2Z"
          fill={fills.base}
          stroke={fills.stroke}
          strokeWidth="0.8"
        />
        <path
          d="M5 4L7.5 1H12.5L15 4H5Z"
          fill={fills.top}
          stroke={fills.stroke}
          strokeWidth="0.8"
        />
      </svg>
    </span>
  );
}

/**
 * Start Small — matches Figma: cream editorial left + lifestyle photo right
 * (soft fabric edge in the asset), Gold default / Silver swap, photos zoomed out 25%.
 */
export function BilvaSmallDenominations({
  data,
}: {
  data?: BilvaLandingPageProps["smallDenominations"];
} = {}) {
  const [selectedWeight, setSelectedWeight] = useState<WeightOption>("1 g");
  const [selectedMetal, setSelectedMetal] = useState<MetalOption>("gold");

  const eyebrow = data?.eyebrow?.trim() || "PRECIOUS STARTS HERE";
  const cmsTitle = data?.title?.trim();
  const titleLines = cmsTitle
    ? cmsTitle
        .split("\n")
        .flatMap((line) => line.trim().split(/\s{2,}/))
        .filter(Boolean)
    : ["Every beginning", "deserves something", "precious."];
  const subtitle =
    data?.subtitle?.trim() ||
    "Discover smaller gold and silver pieces designed for meaningful gifts and thoughtful milestones.";

  const goldVisual =
    data?.backdropSrc ||
    data?.imageSrc ||
    "/images/bilva/small-denominations-gold.png";
  const silverVisual =
    data?.silverBackdropSrc ||
    data?.silverImageSrc ||
    "/images/bilva/small-denominations-silver.png";
  const sceneSrc = selectedMetal === "silver" ? silverVisual : goldVisual;
  const sceneAlt =
    selectedMetal === "silver"
      ? "Bilva silver bars on green velvet steps"
      : "Bilva gold bars on travertine steps with emerald silk drapery";

  const collectionPath =
    selectedMetal === "silver" ? SILVER_COINS_AND_BARS_PATH : GOLD_COINS_AND_BARS_PATH;
  const ctaHref = data?.ctaHref?.trim() || `${collectionPath}?weight=1–10 g`;
  const ctaLabel = (data?.ctaLabel?.trim() || "Explore small coins").replace(/\s*→\s*$/, "");
  const piecesHref = `${collectionPath}?weight=${encodeURIComponent(selectedWeight)}`;

  const purityText = selectedMetal === "gold" ? "24K (999)" : "Silver 999";
  const coinName = `${selectedWeight} ${selectedMetal === "gold" ? "Gold coin" : "Silver coin"}`;

  return (
    <section
      id="small-denominations"
      className="relative w-full select-none overflow-hidden bg-[#FAF7F2] pt-10 pb-6 text-[#0A2D23] sm:pt-12 sm:pb-8 lg:pt-14 lg:pb-10"
      aria-labelledby="small-denominations-heading"
    >
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/*
          Desktop canvas: one composition — cream left / photo right.
          Photo is pinned to the right 58% so the fabric edge reads like the Figma soft join.
        */}
        <div className="relative w-full lg:aspect-[16/10] lg:min-h-[620px] lg:max-h-[740px]">
          {/* RIGHT photo panel (desktop) */}
          <div
            className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden overflow-hidden bg-[#C5CBB8] lg:block"
            style={{ width: "58%" }}
          >
            {/* Zoom out 25%: scale 0.75 inside overflow clip, sage fill in margins */}
            <div className="absolute inset-0 origin-center scale-75">
              <Image
                key={sceneSrc}
                src={sceneSrc}
                alt={sceneAlt}
                fill
                sizes="58vw"
                className="object-cover object-[center_45%] transition-opacity duration-500"
                priority
              />
            </div>
          </div>

          {/* Mobile photo first */}
          <div className="relative mb-6 block h-[260px] overflow-hidden bg-[#C5CBB8] sm:mb-8 sm:h-[340px] lg:hidden">
            <div className="absolute inset-0 origin-center scale-75">
              <Image
                key={`m-${sceneSrc}`}
                src={sceneSrc}
                alt={sceneAlt}
                fill
                sizes="100vw"
                className="object-cover object-[center_40%] transition-opacity duration-500"
                priority
              />
            </div>
            <div className="absolute bottom-3 right-3 z-20 min-w-[170px] rounded-[10px] border border-[#C5A059]/60 bg-[#FAF8F5]/95 p-3.5 shadow-[0_6px_20px_rgba(0,0,0,0.08)] backdrop-blur-md">
              <SelectedSizeCard
                coinName={coinName}
                purityText={purityText}
                piecesHref={piecesHref}
                compact
              />
            </div>
          </div>

          {/* Content grid */}
          <div className="relative z-10 grid h-full grid-cols-1 items-center lg:grid-cols-12">
            <div className="flex max-w-[420px] flex-col justify-center lg:col-span-5 lg:py-6 lg:pr-6">
              <div className="mb-2.5 flex items-center gap-3 sm:mb-3">
                <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A67C44] sm:text-[11.5px]">
                  {eyebrow}
                </span>
                <span className="inline-block h-px w-12 bg-[#C5A059]/70 sm:w-16" aria-hidden />
              </div>

              <h2
                id="small-denominations-heading"
                className="mb-3 font-serif text-[clamp(1.9rem,3.4vw,2.85rem)] font-normal leading-[1.1] tracking-[-0.015em] text-[#0A2D23] sm:mb-3.5"
              >
                {titleLines.map((line, i) => (
                  <span key={`${line}-${i}`} className={cn(i > 0 && "block")}>
                    {line}
                  </span>
                ))}
              </h2>

              <p className="mb-5 max-w-[38ch] font-sans text-[14.5px] leading-[1.65] text-[#3E5B50] sm:mb-6 sm:text-[15px]">
                {subtitle}
              </p>

              <div className="w-full max-w-[375px] rounded-[14px] border border-[#C5A059]/55 bg-[#FAF8F5]/95 p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] backdrop-blur-sm sm:p-5.5">
                <h3 className="mb-3 font-serif text-[16.5px] font-semibold text-[#0A2D23]">
                  Explore by weight
                </h3>

                <div className="mb-2.5 grid grid-cols-4 gap-2">
                  {(["0.5 g", "1 g", "2 g", "5 g"] as WeightOption[]).map((weight) => {
                    const isActive = selectedWeight === weight;
                    return (
                      <button
                        key={weight}
                        type="button"
                        onClick={() => setSelectedWeight(weight)}
                        aria-pressed={isActive}
                        className={cn(
                          "cursor-pointer rounded-[6px] px-1 py-2 text-center font-sans text-[13px] font-medium transition-all duration-200",
                          isActive
                            ? "bg-[#064E3B] font-semibold text-white shadow-xs"
                            : "border border-[#D5CDC0] bg-white text-[#0A2D23] hover:border-[#A67C44] hover:bg-[#FAF8F5]",
                        )}
                      >
                        {weight}
                      </button>
                    );
                  })}
                </div>

                <div className="mb-3 grid grid-cols-2 gap-2.5">
                  {(["gold", "silver"] as MetalOption[]).map((metal) => {
                    const isActive = selectedMetal === metal;
                    return (
                      <button
                        key={metal}
                        type="button"
                        onClick={() => setSelectedMetal(metal)}
                        aria-pressed={isActive}
                        className={cn(
                          "flex cursor-pointer items-center justify-center gap-2 rounded-[6px] px-4 py-2 font-sans text-[13px] font-medium transition-all duration-200",
                          isActive
                            ? "bg-[#064E3B] font-semibold text-white shadow-xs"
                            : "border border-[#D5CDC0] bg-white text-[#4A5D55] hover:border-[#A67C44] hover:bg-[#FAF8F5]",
                        )}
                      >
                        <MetalIcon metal={metal} />
                        <span className="capitalize">{metal}</span>
                      </button>
                    );
                  })}
                </div>

                <Link
                  href={ctaHref}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] bg-[#064E3B] px-4 py-3 font-sans text-[14px] font-medium tracking-[0.02em] text-white shadow-xs transition-all hover:bg-[#033629] active:scale-[0.99]"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden />
                </Link>

                <p className="mt-2.5 font-sans text-[11px] italic text-[#5A7369]">
                  Available weights vary by metal and design.
                </p>
              </div>
            </div>

            {/* Spacer aligns with photo column */}
            <div className="pointer-events-none hidden lg:col-span-7 lg:block" aria-hidden />
          </div>

          {/* Desktop SELECTED SIZE */}
          <div className="absolute bottom-8 right-5 z-20 hidden min-w-[210px] rounded-[12px] border border-[#C5A059]/60 bg-[#FAF8F5]/95 p-4 shadow-[0_8px_28px_rgba(0,0,0,0.08)] backdrop-blur-md sm:bottom-10 sm:right-6 sm:min-w-[230px] sm:p-5 lg:block xl:right-8">
            <SelectedSizeCard
              coinName={coinName}
              purityText={purityText}
              piecesHref={piecesHref}
            />
          </div>
        </div>

        <p className="mt-6 select-text text-center font-serif text-[17px] italic tracking-wide text-[#0A2D23] sm:mt-8 sm:text-[19px]">
          Small in size. Lasting in meaning.
        </p>
      </div>
    </section>
  );
}

function SelectedSizeCard({
  coinName,
  purityText,
  piecesHref,
  compact = false,
}: {
  coinName: string;
  purityText: string;
  piecesHref: string;
  compact?: boolean;
}) {
  return (
    <>
      <div className={cn("mb-1 flex items-center gap-2", !compact && "sm:mb-1.5")}>
        <span className="font-sans text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#A67C44] sm:text-[10px]">
          SELECTED SIZE
        </span>
        <span className="h-px w-7 bg-[#C5A059]/60 sm:w-8" aria-hidden />
      </div>
      <div
        className={cn(
          "font-serif font-semibold leading-tight text-[#0A2D23]",
          compact ? "text-[18px]" : "text-[22px] sm:text-[24px]",
        )}
      >
        {coinName}
      </div>
      <div
        className={cn(
          "font-sans text-[#4A5D55]",
          compact ? "mb-2 text-[11.5px]" : "mb-2.5 text-[12.5px] sm:text-[13px]",
        )}
      >
        {purityText}
      </div>
      <Link
        href={piecesHref}
        className="inline-flex items-center gap-1 font-sans text-[13px] font-medium text-[#0A2D23] underline underline-offset-4 transition-colors hover:text-[#A67C44]"
      >
        View pieces
        <ArrowRight size={13} strokeWidth={2} aria-hidden />
      </Link>
    </>
  );
}
