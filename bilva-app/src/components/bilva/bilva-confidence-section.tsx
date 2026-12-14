"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  CONFIDENCE_REVIEWS,
  CONFIDENCE_STORIES,
} from "@/data/bilva/confidence";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { cn } from "@/lib/utils";

import styles from "./bilva-confidence-section.module.css";
import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

function ChevronLeft() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function QuoteMark() {
  return (
    <svg viewBox="0 0 40 32" fill="currentColor" aria-hidden>
      <path d="M0 32V18.2C0 8.1 5.1 1.8 15.2 0l1.6 4C10.4 5.9 7.5 9.9 7.5 15.6H14.4V32H0Zm22.4 0V18.2C22.4 8.1 27.5 1.8 37.6 0l1.6 4C32.8 5.9 29.9 9.9 29.9 15.6H36.8V32H22.4Z" />
    </svg>
  );
}

function useVisibleStoryCount() {
  const [visible, setVisible] = useState(1);

  useEffect(() => {
    const update = () => {
      if (window.matchMedia("(min-width: 1100px)").matches) setVisible(3);
      else if (window.matchMedia("(min-width: 768px)").matches) setVisible(2);
      else setVisible(1);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return visible;
}

function splitWho(who: string) {
  const [name, role] = who.split("·").map((part) => part.trim());
  return { name: name || who, role: role || "" };
}

function resolveConfidenceReviews(
  cms?: NonNullable<BilvaLandingPageProps["confidence"]>["reviews"],
) {
  if (!cms?.length) return [...CONFIDENCE_REVIEWS];
  const resolved = cms
    .filter((review) => review.quote?.trim())
    .map((review, index) => {
      const fallback = CONFIDENCE_REVIEWS[index % CONFIDENCE_REVIEWS.length];
      const fromWho = review.who?.trim() ? splitWho(review.who.trim()) : null;
      return {
        quote: review.quote.trim(),
        name: review.name?.trim() || fromWho?.name || fallback.name,
        role: review.role?.trim() || fromWho?.role || fallback.role,
        imageSrc: review.imageSrc?.trim() || fallback.imageSrc,
        imageAlt: review.imageAlt?.trim() || fallback.imageAlt,
      };
    });
  return resolved.length ? resolved : [...CONFIDENCE_REVIEWS];
}

/** Customer stories carousel — fixed viewport; center card slightly taller. */
export function BilvaConfidenceSection({
  data,
}: {
  data?: BilvaLandingPageProps["confidence"];
} = {}) {
  const stories = resolveConfidenceReviews(data?.reviews);
  const eyebrow = data?.eyebrow?.trim() || CONFIDENCE_STORIES.eyebrow;
  const headline = data?.title?.trim() || CONFIDENCE_STORIES.headline;
  const lede = data?.lede?.trim() || CONFIDENCE_STORIES.lede;
  const details = (data?.details ?? []).filter((detail) => detail.title?.trim() && detail.body?.trim());
  const visibleCount = useVisibleStoryCount();
  const maxSlide = Math.max(0, stories.length - visibleCount);
  const [slide, setSlide] = useState(0);
  const focusOffset = Math.floor((visibleCount - 1) / 2);
  const focusedIndex = slide + focusOffset;

  useEffect(() => {
    setSlide((current) => Math.min(current, maxSlide));
  }, [maxSlide]);

  const goTo = useCallback(
    (next: number) => {
      setSlide(Math.max(0, Math.min(maxSlide, next)));
    },
    [maxSlide],
  );

  const trackStyle = {
    transform: `translateX(calc(-${slide} * ((100% - (var(--stories-visible) - 1) * var(--stories-gap)) / var(--stories-visible) + var(--stories-gap))))`,
  } as const;

  return (
    <section
      id="customer-experiences"
      className={styles["storiesRoot"]}
      aria-labelledby="customer-experiences-heading"
    >
      <div className={cn(styles["storiesShell"], BILVA_SITE_SHELL_CLASS)}>
        <div className={styles["storiesPanel"]}>
          <span className={styles["quoteBadge"]} aria-hidden>
            <QuoteMark />
          </span>

          <div className={styles["storiesGrid"]}>
            <div className={styles["storiesCopy"]}>
              <p className={styles["storiesEyebrow"]}>{eyebrow}</p>
              <h2
                id="customer-experiences-heading"
                className={styles["storiesHeadline"]}
              >
                {headline}
              </h2>
              <span className={styles["storiesHeadlineRule"]} aria-hidden />
              <p className={styles["storiesLede"]}>{lede}</p>
              {details.length ? (
                <ul className="mb-5 space-y-3">
                  {details.map((detail) => (
                    <li key={detail.id || detail.num}>
                      <p className="font-serif text-[15px] font-semibold text-[#0A2D23]">
                        {detail.num} {detail.title}
                      </p>
                      <p className="font-sans text-[14px] leading-snug text-[#425E53]">{detail.body}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
              <Link href={CONFIDENCE_STORIES.ctaHref} className={styles["storiesCta"]}>
                {CONFIDENCE_STORIES.ctaLabel}
                <span aria-hidden>→</span>
              </Link>
            </div>

            <div className={styles["storiesCarousel"]}>
              <div className={styles["storyViewport"]}>
                <div className={styles["storyTrack"]} style={trackStyle}>
                  {stories.map((card, index) => {
                    const isFocus = index === focusedIndex;
                    return (
                      <figure
                        key={card.name}
                        className={cn(styles["storyCard"], isFocus && styles["storyCardFocus"])}
                        data-focus={isFocus ? "true" : undefined}
                      >
                        <div className={styles["storyPhoto"]}>
                          <Image
                            src={card.imageSrc}
                            alt={card.imageAlt}
                            fill
                            className="object-cover object-top"
                            sizes="(max-width: 767px) 85vw, (max-width: 1099px) 40vw, 18vw"
                          />
                        </div>
                        <div className={styles["storyBody"]}>
                          <blockquote className={styles["storyQuote"]}>
                            “{card.quote}”
                          </blockquote>
                          <span className={styles["storyRule"]} aria-hidden />
                          <figcaption className={styles["storyCaption"]}>
                            <p className={styles["storyName"]}>{card.name}</p>
                            <p className={styles["storyRole"]}>{card.role}</p>
                          </figcaption>
                        </div>
                      </figure>
                    );
                  })}
                </div>
              </div>

              <div className={styles["storiesNav"]}>
                <button
                  type="button"
                  aria-label="Previous stories"
                  onClick={() => goTo(slide - 1)}
                  disabled={slide <= 0}
                  className={styles["navBtn"]}
                >
                  <ChevronLeft />
                </button>
                <button
                  type="button"
                  aria-label="Next stories"
                  onClick={() => goTo(slide + 1)}
                  disabled={slide >= maxSlide}
                  className={styles["navBtn"]}
                >
                  <ChevronRight />
                </button>
                <div className={styles["navDots"]} role="tablist" aria-label="Story slides">
                  {Array.from({ length: maxSlide + 1 }, (_, index) => (
                    <button
                      key={index}
                      type="button"
                      role="tab"
                      aria-selected={index === slide}
                      aria-label={`Slide ${index + 1}`}
                      className={cn(
                        styles["navDot"],
                        index === slide && styles["navDotActive"],
                      )}
                      onClick={() => goTo(index)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
