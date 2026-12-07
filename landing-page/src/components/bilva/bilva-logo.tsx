import React from "react";
import Image from "next/image";

/** Full standard logo — navbar / hero brand. */
const STANDARD_LOGO = "/assets/logo/sri-bilwa-logo.svg";
/** Emblem mark — favicon + footer. */
const FAVICON_LOGO = "/assets/logo/sri-bilwa-favicon.svg";

interface BilvaLogoProps {
  variant?: "navbar" | "header" | "header-clean" | "header-badge" | "master" | "full" | "emblem-only" | "footer";
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function BilvaLogo({ variant = "navbar", className = "", size = "md" }: BilvaLogoProps) {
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
      <div className={`inline-flex items-center gap-3 select-none ${className}`}>
        <Image
          src={FAVICON_LOGO}
          alt="Sri Bilva Jewels"
          width={72}
          height={72}
          className="h-14 w-14 sm:h-16 sm:w-16 object-contain shrink-0"
          unoptimized
        />
        <div className="flex flex-col leading-none">
          <span className="font-serif text-[22px] sm:text-[24px] tracking-[0.08em] text-white font-medium">
            SRI BILVA
          </span>
          <span className="font-sans text-[11px] sm:text-[12px] tracking-[0.28em] text-[#C5A059] uppercase mt-1">
            JEWELS
          </span>
        </div>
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
      ? "h-12 sm:h-14"
      : size === "lg"
        ? "h-16 sm:h-[72px] md:h-20"
        : "h-14 sm:h-16 md:h-[68px]";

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
