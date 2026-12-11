"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";

import {
  SIGNATURE_FEATURED,
  SIGNATURE_SECTION,
  SIGNATURE_STACK,
} from "@/data/bilva/signature";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";
import { cn } from "@/lib/utils";
import type { BilvaLandingPageProps } from "@/lib/bilva-landing-page-props";

export function BilvaSignatureCollection({
  data,
}: {
  data?: BilvaLandingPageProps["signature"];
} = {}) {
  const sectionEyebrow = data?.eyebrow ?? SIGNATURE_SECTION.eyebrow;
  const sectionHeadline = data?.title ?? SIGNATURE_SECTION.headline;
  const sectionSubcopy = data?.subtitle ?? SIGNATURE_SECTION.subcopy;
  const exploreAllHref = data?.viewAllHref ?? SIGNATURE_SECTION.exploreAllHref;
  const exploreAllLabel = data?.viewAllLabel ?? SIGNATURE_SECTION.exploreAllLabel;
  // undefined = no CMS shelf (use static). null = CMS shelf with no catalog products.
  const featured =
    data?.signatureProducts === null
      ? null
      : (data?.signatureProducts?.featured ?? SIGNATURE_FEATURED);
  const stack =
    data?.signatureProducts === null
      ? []
      : (data?.signatureProducts?.stack ?? SIGNATURE_STACK);

  const { has: isWishlisted, toggle: toggleWishlistItem } = useBilvaWishlist();
  if (!featured) return null;
  const featuredSaved = isWishlisted(featured.id);

  return (
    <section
      id="signature-collection"
      className="w-full bg-[#FAF7F2] pt-0 sm:pt-1 pb-16 sm:pb-22 select-none"
      aria-labelledby="signature-heading"
    >
      <div className={BILVA_SITE_SHELL_CLASS}>
        <div className="mb-7 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="mb-1.5 block font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A67C44] sm:text-[12px]">
              {sectionEyebrow}
            </span>
            <h2
              id="signature-heading"
              className="font-serif text-[32px] font-semibold leading-[1.12] tracking-[-0.015em] text-[#0A2D23] sm:text-[40px] lg:text-[46px]"
            >
              {sectionHeadline}
            </h2>
            <p className="mt-1 font-sans text-[14px] font-normal text-[#425E53] sm:text-[15.5px]">
              {sectionSubcopy}
            </p>
          </div>

          <div className="shrink-0 pb-1">
            <Link
              href={exploreAllHref}
              className="group inline-flex cursor-pointer items-center gap-1.5 border-b border-[#0A2D23] pb-0.5 font-sans text-[14px] font-medium text-[#0A2D23] transition-colors hover:border-[#A67C44] hover:text-[#A67C44] sm:text-[15px]"
            >
              <span>{exploreAllLabel}</span>
              <span className="text-[16px] leading-none transition-transform group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-2 lg:gap-7">
          <div className="group relative flex min-h-[380px] flex-col justify-end overflow-hidden rounded-[6px] border border-[#E5DDD0] p-5 shadow-[0_4px_16px_rgba(0,0,0,0.04)] sm:min-h-[540px] sm:p-7 lg:min-h-[620px]">
            <Image
              src={featured.imageSrc}
              alt={featured.imageAlt}
              fill
              className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/25 via-transparent to-transparent" />

            <div className="relative z-10 w-full max-w-[340px] rounded-[4px] border border-white/80 bg-[#FAF8F5]/92 p-5 shadow-[0_8px_24px_rgba(0,0,0,0.08)] backdrop-blur-md transition-all duration-300 sm:w-[85%] sm:p-6">
              <span className="mb-1 block font-sans text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#B6914C]">
                {featured.badge}
              </span>
              <h3 className="font-serif text-[21px] font-semibold leading-tight text-[#0A2D23] sm:text-[23px]">
                {featured.title}
              </h3>
              <p className="mb-2 mt-1 font-sans text-[12.5px] font-normal text-[#476156]">
                {featured.subtitle}
              </p>
              <div className="mb-4 font-sans text-[22px] font-bold text-[#0A2D23] sm:text-[24px]">
                {featured.price}
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href={featured.href}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] bg-[#064E3B] px-5 py-2.5 font-sans text-[13px] font-medium text-white shadow-xs transition-all duration-200 hover:bg-[#033629] hover:shadow-md active:scale-95"
                >
                  <span>View piece</span>
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    toggleWishlistItem({
                      id: featured.id,
                      title: featured.title,
                      subtitle: featured.subtitle,
                      href: featured.href,
                      image: featured.imageSrc,
                      alt: featured.imageAlt,
                      price: featured.price,
                    })
                  }
                  aria-pressed={featuredSaved}
                  aria-label={`${featuredSaved ? "Remove from" : "Add to"} wishlist: ${featured.title}`}
                  className="cursor-pointer rounded-full p-2 text-[#0A2D23] transition-colors hover:bg-black/5"
                >
                  <Heart
                    size={20}
                    className={cn(
                      "transition-colors duration-200",
                      featuredSaved
                        ? "fill-[#D94F4F] text-[#D94F4F]"
                        : "text-[#0A2D23] hover:text-[#B6914C]",
                    )}
                    strokeWidth={1.75}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 sm:gap-5">
            {stack.map((piece) => (
              <div
                key={piece.id}
                className={cn(
                  "group flex flex-1 flex-col items-stretch overflow-hidden rounded-[5px] border shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-all duration-300 hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)] sm:flex-row",
                  piece.cardTone === "sage"
                    ? "border-[#DAE4DA] bg-[#EEF4EE] hover:border-[#A2BFA6]"
                    : "border-[#E7DFD3] bg-[#FAF8F5] hover:border-[#C5A059]/80",
                )}
              >
                <div
                  className={cn(
                    "relative aspect-[4/3] w-full min-h-[170px] shrink-0 overflow-hidden sm:aspect-auto sm:min-h-0 sm:w-[44%]",
                    piece.cardTone === "sage" ? "bg-[#DEE8DE]" : "bg-[#EAE2D5]",
                  )}
                >
                  <Image
                    src={piece.imageSrc}
                    alt={piece.imageAlt}
                    fill
                    className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 640px) 100vw, 25vw"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-center p-5 sm:p-5.5">
                  <span
                    className={cn(
                      "mb-1 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] sm:text-[10.5px]",
                      piece.cardTone === "sage" ? "text-[#A67C44]" : "text-[#B6914C]",
                    )}
                  >
                    {piece.badge}
                  </span>
                  <h3 className="font-serif text-[19px] font-semibold leading-tight text-[#0A2D23] transition-colors group-hover:text-[#8D6B30] sm:text-[20px]">
                    {piece.title}
                  </h3>
                  <p className="mb-2 mt-1 font-sans text-[12.5px] font-normal text-[#4F675D]">
                    {piece.subtitle}
                  </p>
                  <div className="mb-3 font-sans text-[20px] font-bold text-[#0A2D23] sm:text-[21px]">
                    {piece.price}
                  </div>
                  <div>
                    <Link
                      href={piece.href}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] bg-[#064E3B] px-4 py-2 font-sans text-[12.5px] font-medium text-white shadow-xs transition-all duration-200 hover:bg-[#033629] hover:shadow-md active:scale-95"
                    >
                      <span>View piece</span>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
