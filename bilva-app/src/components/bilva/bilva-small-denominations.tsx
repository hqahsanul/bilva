"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { cn } from "@/lib/utils";
import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";
import {
  GOLD_COINS_AND_BARS_PATH,
  SILVER_COINS_AND_BARS_PATH,
} from "@/lib/bilva-collection-routes";

type GoldWeight = "0.5 g" | "1 g" | "2 g" | "5 g";
type SilverWeight = "5 g" | "10 g" | "50 g" | "100 g";
type WeightOption = GoldWeight | SilverWeight;
type MetalOption = "gold" | "silver";

const GOLD_WEIGHTS: readonly GoldWeight[] = ["0.5 g", "1 g", "2 g", "5 g"];
const SILVER_WEIGHTS: readonly SilverWeight[] = ["5 g", "10 g", "50 g", "100 g"];

function weightsFor(metal: MetalOption): readonly WeightOption[] {
  return metal === "gold" ? GOLD_WEIGHTS : SILVER_WEIGHTS;
}

/** Pixel boxes on the original photos. Corners are top-left, top-right, bottom-right, bottom-left. */
type Corners = [number, number, number, number];
type BarGeom = {
  x: number;
  y: number;
  w: number;
  h: number;
  rx: Corners;
  ry: Corners;
};
type MetalScene = { width: number; height: number; bars: readonly BarGeom[] };

const GOLD_SCENE: MetalScene = {
  width: 1535,
  height: 1024,
  bars: [
    { x: 351, y: 524, w: 188, h: 304, rx: [46, 45, 43, 44], ry: [48, 45, 46, 45] },
    { x: 580, y: 382, w: 220, h: 382, rx: [57, 53, 53, 54], ry: [53, 55, 55, 53] },
    { x: 842, y: 269, w: 257, h: 427, rx: [66, 60, 62, 60], ry: [62, 62, 61, 60] },
    { x: 1132, y: 122, w: 308, h: 508, rx: [74, 70, 71, 70], ry: [73, 70, 70, 68] },
  ],
};

const SILVER_SCENE: MetalScene = {
  width: 1536,
  height: 1024,
  bars: [
    { x: 436, y: 516, w: 172, h: 329, rx: [37, 35, 32, 35], ry: [38, 37, 35, 36] },
    { x: 626, y: 396, w: 209, h: 392, rx: [49, 48, 45, 47], ry: [48, 49, 46, 47] },
    { x: 853, y: 283, w: 253, h: 450, rx: [55, 52, 51, 52], ry: [53, 52, 53, 54] },
    { x: 1131, y: 140, w: 320, h: 529, rx: [70, 67, 67, 65], ry: [68, 68, 68, 67] },
  ],
};

function pct(n: number, d: number) {
  return `${(n / d) * 100}%`;
}

function overlayStyle(scene: MetalScene, bar: BarGeom): CSSProperties {
  const { width: W, height: H } = scene;
  const { x, y, w, h, rx, ry } = bar;
  const clip = `inset(0 round ${rx.map((r) => pct(r, w)).join(" ")} / ${ry.map((r) => pct(r, h)).join(" ")})`;
  return {
    left: pct(x, W),
    top: pct(y, H),
    width: pct(w, W),
    height: pct(h, H),
    backgroundSize: `${pct(W, w)} ${pct(H, h)}`,
    backgroundPosition: `${pct(x, W - w)} ${pct(y, H - h)}`,
    clipPath: clip,
    WebkitClipPath: clip,
  };
}

function BarScene({
  src,
  alt,
  active,
  weights,
  scene,
}: {
  src: string;
  alt: string;
  active: WeightOption | null;
  weights: readonly WeightOption[];
  scene: MetalScene;
}) {
  return (
    <div
      className="relative w-full overflow-hidden bg-[#FAF7F2]"
      style={{ aspectRatio: `${scene.width} / ${scene.height}` }}
    >
      <img
        src={src}
        alt={alt}
        width={scene.width}
        height={scene.height}
        className="block h-full w-full"
        draggable={false}
      />
      {scene.bars.map((bar, index) => {
        const on = active != null && active === weights[index];
        return (
          <div
            key={weights[index] ?? index}
            aria-hidden
            className="bilva-bar-overlay pointer-events-none absolute bg-no-repeat"
            style={{
              ...overlayStyle(scene, bar),
              backgroundImage: `url("${src}")`,
              opacity: on ? 1 : 0,
              transform: on ? "scale(1.13)" : "scale(1)",
              transformOrigin: "center bottom",
              transition:
                "transform 650ms cubic-bezier(.22,1,.36,1), opacity 350ms ease",
              zIndex: on ? 2 : 1,
            }}
          />
        );
      })}
    </div>
  );
}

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
 * Start Small — Figma: cream copy left, photo full-bleed on the right
 * (no mat). Gold default / Silver swaps the photo. Size card sits on the image.
 */
export function BilvaSmallDenominations({
  data,
}: {
  data?: BilvaLandingPageProps["smallDenominations"];
} = {}) {
  const [selectedWeight, setSelectedWeight] = useState<WeightOption | null>("1 g");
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
  const weightChoices = weightsFor(selectedMetal);
  const piecesHref = `${collectionPath}?weight=${encodeURIComponent(selectedWeight ?? weightChoices[1])}`;

  const purityText = selectedWeight
    ? selectedMetal === "gold"
      ? "24K (999)"
      : "Silver 999"
    : "Choose a weight";
  const coinName = selectedWeight
    ? `${selectedWeight} ${selectedMetal === "gold" ? "Gold coin" : "Silver bar"}`
    : "Select a size";

  const chooseWeight = (weight: WeightOption) => {
    setSelectedWeight((current) => (current === weight ? null : weight));
  };

  return (
    <section
      id="small-denominations"
      className="relative w-full select-none overflow-hidden bg-[#FAF7F2] pt-10 pb-6 text-[#0A2D23] sm:pt-12 sm:pb-8 lg:pt-14 lg:pb-10"
      aria-labelledby="small-denominations-heading"
    >
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          .bilva-bar-overlay { transition: none !important; transform: none !important; }
        }
      `}</style>
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/*
          Slanted join: photo’s left edge runs from upper-right down toward the copy
          (wider at the bottom), matching the Figma diagonal.
        */}
        <div className="relative lg:min-h-[600px]">
          {/* Mobile photo with a slanted bottom edge */}
          <div
            className="relative mb-6 w-full overflow-hidden bg-[#FAF7F2] lg:hidden"
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 86%, 0 100%)" }}
          >
            <BarScene
              src={sceneSrc}
              alt={sceneAlt}
              active={selectedWeight}
              weights={weightChoices}
              scene={selectedMetal === "gold" ? GOLD_SCENE : SILVER_SCENE}
            />
            <div className="absolute bottom-8 right-3 z-20 min-w-[170px] rounded-[10px] border border-[#C5A059]/55 bg-[#FAF8F5]/95 p-3.5 shadow-[0_6px_20px_rgba(0,0,0,0.08)] backdrop-blur-md">
              <SelectedSizeCard
                coinName={coinName}
                purityText={purityText}
                piecesHref={piecesHref}
                compact
              />
            </div>
          </div>

          {/* Desktop photo — diagonal left edge. The photo itself is not scaled. */}
          <div
            className="absolute inset-y-0 right-0 z-0 hidden items-center overflow-hidden lg:flex"
            style={{
              width: "66%",
              clipPath: "polygon(18% 0, 100% 0, 100% 100%, 0% 100%)",
            }}
          >
            <div className="relative w-full">
              <BarScene
              src={sceneSrc}
              alt={sceneAlt}
              active={selectedWeight}
              weights={weightChoices}
              scene={selectedMetal === "gold" ? GOLD_SCENE : SILVER_SCENE}
            />
              <div className="pointer-events-auto absolute bottom-4 right-4 z-20 min-w-[210px] rounded-[12px] border border-[#C5A059]/55 bg-[#FAF8F5]/95 p-4 shadow-[0_8px_28px_rgba(0,0,0,0.08)] backdrop-blur-md sm:bottom-5 sm:right-5 sm:min-w-[230px] sm:p-5">
                <SelectedSizeCard
                  coinName={coinName}
                  purityText={purityText}
                  piecesHref={piecesHref}
                />
              </div>
            </div>
          </div>

            <div className="relative z-10 flex max-w-[420px] flex-col justify-center lg:min-h-[600px] lg:w-[42%] lg:py-6 lg:pr-6">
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
                  {weightChoices.map((weight) => {
                    const isActive = selectedWeight === weight;
                    return (
                      <button
                        key={weight}
                        type="button"
                        onClick={() => chooseWeight(weight)}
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
                        onClick={() => {
                          if (metal === selectedMetal) return;
                          const currentIndex = weightChoices.indexOf(selectedWeight ?? weightChoices[1]);
                          const nextWeights = weightsFor(metal);
                          setSelectedMetal(metal);
                          setSelectedWeight(nextWeights[currentIndex] ?? nextWeights[1]);
                        }}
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
        </div>

        <div className="mt-8 flex select-text items-center gap-4 sm:mt-10 sm:gap-6">
          <span className="h-px min-w-8 flex-1 bg-[#C5A059]" aria-hidden />
          <p className="shrink-0 text-center font-serif text-[17px] font-semibold italic tracking-wide text-[#0A2D23] sm:text-[19px]">
            Small in size. Lasting in meaning.
          </p>
          <span className="h-px min-w-8 flex-1 bg-[#C5A059]" aria-hidden />
        </div>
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
