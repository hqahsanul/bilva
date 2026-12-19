import React from "react";
import Image from "next/image";

/** Full standard logo — navbar / hero brand. */
const STANDARD_LOGO = "/assets/logo/sri-bilva-main-logo.png";
/** Mono gold logo — footer (dark backgrounds). */
const FOOTER_LOGO = "/assets/logo/sri-bilva-mono-gold.png";
/** Emblem mark — favicon. */
const FAVICON_LOGO = "/assets/logo/sri-bilva-favicon.svg";

interface BilvaLogoProps {
  variant?: "product" | "product-footer" | "navbar" | "header" | "header-clean" | "header-badge" | "master" | "full" | "emblem-only" | "footer";
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function BilvaLogo({ variant = "navbar", className = "", size = "md" }: BilvaLogoProps) {
  if (variant === "product" || variant === "product-footer") {
    const footer = variant === "product-footer";
    return (
      <span className="inline-flex items-center gap-2">
        <svg viewBox="0 0 62 58" aria-hidden className={footer ? "w-16 sm:w-20" : "w-9 sm:w-14"} fill="var(--bilva-gold)">
          <path d="M31 1C19 13 17 22 30 32V12l2 20C45 22 43 13 31 1ZM1 34Q21 24 29 45L11 37l17 10Q11 56 1 34ZM61 34Q41 24 33 45l18-8-17 10Q51 56 61 34Z"/>
          <path d="M31 30V57M24 45l7 4 7-4" stroke="var(--bilva-gold)" fill="none" strokeWidth="1.4"/>
        </svg>
        <span className={footer ? "border-l border-bilva-gold pl-4 text-white" : "text-[var(--bilva-gold-deep)]"}>
          <span className={footer ? "block font-serif text-4xl leading-none tracking-widest sm:text-5xl" : "block font-serif text-xl leading-none tracking-[.12em] sm:text-[29px]"}>BILVA</span>
          {footer && <span className="block text-sm">Precious pieces. Thoughtfully chosen.</span>}
        </span>
      </span>
    );
  }
  if (variant === "emblem-only") {
    return (
      <div className={`relative w-9 h-9 sm:w-10 sm:h-10 ${className}`}>
        <Image
          src={FAVICON_LOGO}
          alt="Sri Bilva Jewels"
          width={40}
          height={40}
          className="w-full h-full object-contain"
          unoptimized
        />
      </div>
    );
  }

  if (variant === "footer") {
    return (
      <div className={`inline-flex items-center select-none ${className}`}>
        <Image
          src={FOOTER_LOGO}
          alt="Sri Bilva Jewels"
          width={220}
          height={220}
          className="h-28 w-auto object-contain sm:h-32 md:h-36"
          unoptimized
        />
      </div>
    );
  }

  if (variant === "master" || variant === "full") {
    return (
      <div className={`flex flex-col items-center select-none ${className}`}>
        <div className="relative w-48 sm:w-56 aspect-square">
          <Image
            src={STANDARD_LOGO}
            alt="Sri Bilva Jewels - Divine Elegance, Timeless Beauty"
            fill
            className="object-contain"
            priority
            unoptimized
          />
        </div>
      </div>
    );
  }

  const heightClass =
    size === "sm"
      ? "h-16 sm:h-[4.5rem]"
      : size === "lg"
        ? "h-24 sm:h-28 md:h-32"
        : "h-[5.5rem] origin-left scale-110 sm:h-24 md:h-[6.75rem]";

  return (
    <div className={`inline-flex items-center select-none ${className}`}>
      <Image
        src={STANDARD_LOGO}
        alt="Sri Bilva Jewels"
        width={220}
        height={220}
        className={`${heightClass} w-auto object-contain`}
        priority
        unoptimized
      />
    </div>
  );
}
