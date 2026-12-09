"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { cn } from "@/lib/utils";
import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";
import { GOLD_COINS_AND_BARS_PATH, SILVER_COINS_AND_BARS_PATH } from "@/lib/bilva-collection-routes";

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

export function BilvaSmallDenominations({
  data,
}: {
  data?: BilvaLandingPageProps["smallDenominations"];
} = {}) {
  const [selectedWeight, setSelectedWeight] = useState<WeightOption>("1 g");
  const [selectedMetal, setSelectedMetal] = useState<MetalOption>("gold");

  const eyebrow = data?.eyebrow ?? "PRECIOUS STARTS HERE";
  const cmsTitle = data?.title;
  const titleLines = cmsTitle
    ? cmsTitle
        .split("\n")
        .flatMap((line) => line.trim().split(/\s{2,}/))
        .filter(Boolean)
    : ["Every beginning", "deserves something", "precious."];
  const subtitle =
    data?.subtitle ??
    "Discover smaller gold and silver pieces designed for meaningful gifts and thoughtful milestones.";

  const goldVisual =
    data?.backdropSrc ??
    data?.imageSrc ??
    "/images/bilva/small-denominations-gold.png";
  const silverVisual =
    data?.silverBackdropSrc ??
    data?.silverImageSrc ??
    "/images/bilva/small-denominations-silver.png";
  const sceneSrc = selectedMetal === "silver" ? silverVisual : goldVisual;
  const sceneAlt =
    selectedMetal === "silver"
      ? "Bilva silver bars on green velvet steps"
      : "Bilva gold bars on travertine steps with emerald silk drapery";

  const defaultHref =
    selectedMetal === "silver" ? SILVER_COINS_AND_BARS_PATH : GOLD_COINS_AND_BARS_PATH;
  const ctaHref = data?.ctaHref ?? `${defaultHref}?weight=1–10 g`;
  const ctaLabel = data?.ctaLabel ?? "Explore small coins";

  const purityText = selectedMetal === "gold" ? "24K (999)" : "Silver 999";
  const coinName = `${selectedWeight} ${selectedMetal === "gold" ? "Gold coin" : "Silver coin"}`;
  const piecesHref = `${defaultHref}?weight=${encodeURIComponent(selectedWeight)}`;

  return (
    <section
      id="small-denominations"
      className="relative w-full select-none overflow-hidden bg-[#FAF7F2] py-10 text-[#0A2D23] sm:py-12 lg:py-14"
      aria-labelledby="small-denominations-heading"
    >
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/* Split layout: copy left, photo right (matches design) */}
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10 xl:gap-12">
          {/* LEFT — cream editorial column */}
          <div className="flex flex-col justify-center lg:col-span-5">
            <div className="mb-3 flex items-center gap-3 sm:mb-3.5">
              <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A67C44] sm:text-[11.5px]">
                {eyebrow}
              </span>
              <span className="inline-block h-px w-12 bg-[#C5A059]/70 sm:w-16" aria-hidden />
            </div>

            <h2
              id="small-denominations-heading"
              className="mb-3 max-w-[22ch] font-serif text-[clamp(1.85rem,3.2vw,2.75rem)] font-normal leading-[1.12] tracking-[-0.015em] text-[#0A2D23] sm:mb-3.5"
            >
              {titleLines.map((line, i) => (
                <span key={`${line}-${i}`} className={i > 0 ? "block" : undefined}>
                  {line}
                </span>
              ))}
            </h2>

            <p className="mb-6 max-w-[38ch] font-sans text-[14.5px] font-normal leading-[1.65] text-[#3E5B50] sm:mb-7 sm:text-[15px]">
              {subtitle}
            </p>

            <div className="w-full max-w-[390px] rounded-[14px] border border-[#C5A059]/45 bg-[#FAF8F5] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] sm:p-5.5">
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
                <span>{ctaLabel.replace(/\s*→\s*$/, "")}</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden />
              </Link>

              <p className="mt-2.5 font-sans text-[11px] italic text-[#5A7369]">
                Available weights vary by metal and design.
              </p>
            </div>
          </div>

          {/* RIGHT — photo panel with zoomed-out metal scene */}
          <div className="relative lg:col-span-7">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[4px] bg-[#E7E2D8] sm:aspect-[5/4] lg:aspect-auto lg:min-h-[560px] lg:h-full">
              <Image
                key={sceneSrc}
                src={sceneSrc}
                alt={sceneAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="origin-center object-cover object-center scale-75 transition-opacity duration-500"
                priority
              />

              {/* SELECTED SIZE card */}
              <div className="absolute bottom-3 right-3 z-20 min-w-[168px] rounded-[10px] border border-[#C5A059]/60 bg-[#FAF8F5]/95 p-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.08)] backdrop-blur-md sm:bottom-5 sm:right-5 sm:min-w-[210px] sm:rounded-[12px] sm:p-4 lg:bottom-6 lg:right-6 lg:min-w-[230px] lg:p-5">
                <div className="mb-1 flex items-center gap-2 sm:mb-1.5">
                  <span className="font-sans text-[9px] font-semibold uppercase tracking-[0.2em] text-[#A67C44] sm:text-[10px]">
                    SELECTED SIZE
                  </span>
                  <span className="h-px w-6 bg-[#C5A059]/60 sm:w-8" aria-hidden />
                </div>
                <div className="font-serif text-[18px] font-semibold leading-tight text-[#0A2D23] sm:text-[22px] lg:text-[24px]">
                  {coinName}
                </div>
                <div className="mb-2 font-sans text-[11.5px] text-[#4A5D55] sm:mb-2.5 sm:text-[13px]">
                  {purityText}
                </div>
                <Link
                  href={piecesHref}
                  className="inline-flex items-center gap-1 font-sans text-[12px] font-medium text-[#0A2D23] underline underline-offset-4 transition-colors hover:text-[#A67C44] sm:text-[13px]"
                >
                  View pieces
                  <ArrowRight size={13} strokeWidth={2} aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <p className="select-text mt-8 pb-1 text-center font-serif text-[17px] italic tracking-wide text-[#0A2D23] sm:mt-10 sm:text-[19px]">
          Small in size. Lasting in meaning.
        </p>
      </div>
    </section>
  );
}
