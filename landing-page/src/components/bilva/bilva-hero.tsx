"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";

import { HERO_SLIDES, type BilvaHeroSlide } from "@/data/bilva/hero";
import { BILVA_SITE_FRAME_CLASS } from "@/lib/bilva-site-shell";
import { cn } from "@/lib/utils";

export function BilvaHero({
  data,
}: {
  data?: { slides?: BilvaHeroSlide[] } | null;
} = {}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const slides = (
    data?.slides && data.slides.length > 0 ? data.slides : HERO_SLIDES
  ).map((slide, index) =>
    index === 0 || slide.imageSrc.includes("hero-gold-bars")
      ? {
          ...slide,
          imageSrc: HERO_SLIDES[0]?.imageSrc ?? "/images/bilva/brand/hero.png",
          imageAlt: HERO_SLIDES[0]?.imageAlt ?? slide.imageAlt,
        }
      : slide,
  );
  const currentSlide = slides[currentIndex] as BilvaHeroSlide;
  const totalSlides = slides.length;

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % totalSlides);
    setProgress(0);
  }, [totalSlides]);

  const goToPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
    setProgress(0);
  }, [totalSlides]);

  const goToSlide = (idx: number) => {
    setCurrentIndex(idx);
    setProgress(0);
  };

  useEffect(() => {
    if (isPaused) return;

    const intervalTime = 7000;
    const stepTime = 100;
    const increment = (stepTime / intervalTime) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          goToNext();
          return 0;
        }
        return prev + increment;
      });
    }, stepTime);

    return () => clearInterval(timer);
  }, [isPaused, goToNext]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowRight") goToNext();
      if (e.key === "ArrowLeft") goToPrev();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goToNext, goToPrev]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const deltaX = touchStartX.current - touchEndX;

    if (deltaX > 50) {
      goToNext();
    } else if (deltaX < -50) {
      goToPrev();
    }
    touchStartX.current = null;
  };

  return (
    <section
      className="bilva-section relative select-none bg-[#FAF7F2]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-roledescription="carousel"
      aria-label="Bilva Signature Collection Hero"
    >
      <div
        className={cn(
          BILVA_SITE_FRAME_CLASS,
          "relative grid h-[min(54svh,500px)] min-h-[380px] max-h-[500px] overflow-hidden sm:h-[calc(100svh-180px)] sm:min-h-[440px] sm:max-h-[580px] lg:max-h-[640px]",
          "grid-cols-1 lg:grid-cols-[minmax(0,0.68fr)_minmax(0,1.32fr)]",
        )}
      >
        {/* LEFT — cream copy panel; right edge fades into the photo */}
        <div className="relative z-20 flex flex-col justify-between bg-transparent px-4 pb-24 pt-16 sm:px-8 sm:pb-28 sm:pt-20 lg:justify-center lg:bg-gradient-to-r lg:from-[#FAF7F2] lg:from-[64%] lg:via-[#FAF7F2]/80 lg:via-[84%] lg:to-transparent lg:px-12 lg:pb-10 lg:pt-0">
          <div className="max-w-[34rem] lg:max-w-[36rem]">
            <div className="mb-3 sm:mb-3.5">
              <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B6914C] sm:text-[12px]">
                {currentSlide.eyebrow}
              </span>
            </div>

            <h1 className="mb-4 font-serif text-[30px] font-semibold leading-[1.08] tracking-[-0.02em] text-[#0A2D23] sm:mb-5 sm:text-[44px] lg:text-[52px] xl:text-[56px]">
              <span className="block sm:whitespace-nowrap">{currentSlide.headlineLine1}</span>
              <span className="block sm:whitespace-nowrap">{currentSlide.headlineLine2}</span>
            </h1>

            <p className="mb-7 max-w-[22.5rem] font-sans text-[15px] font-normal leading-[1.55] tracking-[0.01em] text-[#2F2F2F] sm:mb-8 sm:max-w-[24rem] sm:text-[16.5px] sm:leading-[1.6]">
              {`${currentSlide.descriptionLine1} ${currentSlide.descriptionLine2}`.replace(
                /\s+/g,
                " ",
              )}
            </p>

            <div className="flex flex-wrap items-center gap-5 sm:gap-7">
              <a
                href={currentSlide.primaryCtaHref}
                className="inline-flex cursor-pointer items-center justify-center rounded-[3px] bg-[#064E3B] px-6 py-3 font-sans text-[13.5px] font-medium tracking-[0.02em] text-white shadow-xs transition-all duration-200 hover:bg-[#033629] hover:shadow-md active:scale-[0.98] sm:px-7 sm:py-3.5 sm:text-[14px]"
              >
                <span>{currentSlide.primaryCtaText}</span>
              </a>

              <a
                href={currentSlide.secondaryCtaHref}
                className="group inline-flex cursor-pointer items-center gap-2 py-1 font-sans text-[14.5px] font-medium text-[#0A2D23] transition-colors hover:text-[#B6914C]"
              >
                <span className="border-b border-[#0A2D23] pb-0.5 transition-colors group-hover:border-[#B6914C]">
                  {currentSlide.secondaryCtaText}
                </span>
                <span className="text-[16px] leading-none transition-transform group-hover:translate-x-1">
                  →
                </span>
              </a>
            </div>
          </div>

          {/* Slide progress — lives on the cream panel */}
          <div className="pointer-events-auto absolute bottom-5 left-4 z-30 flex items-center gap-2 sm:bottom-7 sm:left-8 sm:gap-5 lg:left-12">
            <span className="shrink-0 font-sans text-[11px] font-semibold tracking-wider text-[#0A2D23] sm:text-[13px]">
              {currentSlide.number} / 0{totalSlides}
            </span>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {slides.map((s, idx) => {
                const isActive = idx <= currentIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    className={`h-1 w-8 shrink-0 cursor-pointer rounded-full transition-colors sm:w-14 ${
                      isActive ? "bg-[#C29648]" : "bg-[#CAD5CF]"
                    }`}
                    aria-label={`Go to slide ${idx + 1}`}
                    aria-current={idx === currentIndex ? "true" : undefined}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT — hero photography; pulled slightly under the cream fade */}
        <div className="pointer-events-none absolute inset-0 z-10 lg:pointer-events-auto lg:relative lg:inset-auto lg:-ml-16 xl:-ml-20">
          <div className="absolute inset-0 lg:relative lg:h-full lg:min-h-full">
            {slides.map((s, idx) => {
              const isActive = idx === currentIndex;
              return (
                <div
                  key={s.id}
                  className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                    isActive ? "z-0 opacity-100" : "-z-10 opacity-0"
                  }`}
                >
                  <div className="relative h-full w-full">
                    <Image
                      src={s.imageSrc}
                      alt={s.imageAlt}
                      fill
                      priority={idx === 0}
                      className="object-cover object-[48%_center] sm:object-[38%_center] lg:object-[24%_center]"
                      sizes="(max-width: 1024px) 100vw, 65vw"
                    />

                    {/* Soft edge into the cream copy panel */}
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 w-[72%] bg-gradient-to-r from-[#FAF7F2] via-[#FAF7F2]/80 to-transparent sm:w-[58%] lg:w-[50%] lg:from-[#FAF7F2]/95 lg:via-[#FAF7F2]/40 lg:via-[50%] lg:to-transparent"
                      aria-hidden
                    />

                    {/* Mobile: keep copy readable over the photo */}
                    <div
                      className="pointer-events-none absolute inset-0 bg-[#FAF7F2]/70 lg:hidden"
                      aria-hidden
                    />
                  </div>
                </div>
              );
            })}

            {/* Vertical series label on the image edge */}
            {currentSlide.seriesTag.trim() ? (
              <div
                className="pointer-events-none absolute right-3 top-[18%] z-30 hidden select-none flex-col items-center sm:right-6 sm:top-[16%] lg:flex xl:right-10"
                aria-label={currentSlide.seriesTag}
              >
                <span
                  className="mb-2.5 h-6 w-px shrink-0 bg-[#C9A96A] opacity-95"
                  aria-hidden
                />
                <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.32em] text-[#C9A96A] [text-orientation:mixed] [writing-mode:vertical-rl] drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)]">
                  {currentSlide.seriesTag}
                </span>
              </div>
            ) : null}

            {/* UP NEXT + arrows — sit on the image panel */}
            <div className="pointer-events-auto absolute bottom-5 right-4 z-30 flex items-center gap-2.5 sm:bottom-7 sm:right-8 sm:gap-3.5 lg:right-10">
              <button
                type="button"
                onClick={goToNext}
                className="group hidden cursor-pointer items-center gap-1.5 transition-opacity hover:opacity-90 sm:inline-flex sm:gap-2"
                aria-label={`Next: ${currentSlide.upNextTitle}`}
              >
                <span className="font-sans text-[11px] font-medium uppercase tracking-[0.18em] text-white/80 drop-shadow-xs">
                  UP NEXT
                </span>
                <span className="text-[11px] font-light text-white/45">/</span>
                <span className="font-sans text-[13px] font-medium tracking-[0.02em] text-white drop-shadow-xs sm:text-[13.5px]">
                  {currentSlide.upNextTitle}
                </span>
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={goToPrev}
                  aria-label="Previous slide"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#0A2D23]/35 bg-[#FAF7F2]/70 text-[#0A2D23] backdrop-blur-[1px] transition-all duration-200 hover:border-[#0A2D23] hover:bg-[#FAF7F2] active:scale-95 sm:h-9 sm:w-9 lg:border-white/75 lg:bg-white/10 lg:text-white lg:hover:border-white lg:hover:bg-white/20"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={goToNext}
                  aria-label="Next slide"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#0A2D23]/35 bg-[#FAF7F2]/70 text-[#0A2D23] backdrop-blur-[1px] transition-all duration-200 hover:border-[#0A2D23] hover:bg-[#FAF7F2] active:scale-95 sm:h-9 sm:w-9 lg:border-white/75 lg:bg-white/10 lg:text-white lg:hover:border-white lg:hover:bg-white/20"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
