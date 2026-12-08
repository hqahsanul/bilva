"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, Search, X } from "lucide-react";
import { useMemo, type ReactNode } from "react";

import { SEARCH_PATH } from "@/lib/bilva-collection-routes";
import { useBilvaBag } from "@/lib/bilva-bag-store";
import { useBilvaToast } from "@/lib/bilva-toast";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";
import {
  SEARCH_CATEGORIES,
  SEARCH_PREVIEW_PRODUCTS,
  SEARCH_SUGGESTIONS,
} from "@/data/bilva/search";

const TEAL = "#387C71";

const SUGGESTED_SEARCHES = SEARCH_SUGGESTIONS;
const MATCHING_CATEGORIES = SEARCH_CATEGORIES;
const PREVIEW_PRODUCTS = SEARCH_PREVIEW_PRODUCTS;

function matchQuery(query: string, text: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return text.toLowerCase().includes(q);
}

export type BilvaSearchOverlayProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onClose: () => void;
  onSubmit?: () => void;
};

export function BilvaSearchOverlay({
  query,
  onQueryChange,
  onClose,
  onSubmit,
}: BilvaSearchOverlayProps) {
  const trimmed = query.trim();
  const displayQuery = trimmed;
  const { add: addToBag, has: isInBag, remove: removeFromBag } = useBilvaBag();
  const { has: isWishlisted, toggle: toggleWishlistItem } = useBilvaWishlist();
  const { show: showToast } = useBilvaToast();

  const suggestions = useMemo(
    () => SUGGESTED_SEARCHES.filter((item) => matchQuery(query, item)),
    [query]
  );

  const categories = useMemo(
    () => MATCHING_CATEGORIES.filter((item) => matchQuery(query, item.label)),
    [query]
  );

  const showEmptyHints = trimmed.length === 0;
  const suggestionList =
    showEmptyHints ? SUGGESTED_SEARCHES : suggestions.length ? suggestions : SUGGESTED_SEARCHES;
  const categoryList =
    showEmptyHints ? MATCHING_CATEGORIES : categories.length ? categories : MATCHING_CATEGORIES;

  const handleAddToBag = (product: (typeof PREVIEW_PRODUCTS)[number]) => {
    if (isInBag(product.id)) {
      showToast(`Already in bag · ${product.title}`, {
        action: {
          label: "Remove",
          onClick: () => {
            removeFromBag(product.id);
            showToast(`Removed from bag · ${product.title}`);
          },
        },
      });
      return;
    }
    addToBag({
      id: product.id,
      title: product.title,
      subtitle: product.subtitle,
      href: product.href,
      image: product.image,
      alt: product.alt,
      price: product.price,
    });
    showToast(`Added to bag · ${product.title}`);
  };

  return (
    <div
      className="relative mx-auto w-full max-w-[960px] rounded-[6px] border border-[#E2DDD5] bg-white px-4 pb-3 pt-3 shadow-[0_12px_28px_rgba(0,0,0,0.07)] sm:px-5 sm:pb-3.5 sm:pt-3.5 animate-in fade-in slide-in-from-top-1 duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Search Bilva"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-[#6B7C75] transition-colors hover:bg-[#F5F2EC] hover:text-[#0A2D23]"
        aria-label="Close search"
      >
        <X size={18} strokeWidth={1.75} />
      </button>

      <div className="flex flex-col gap-2 pr-9 sm:flex-row sm:items-center sm:gap-2.5 sm:pr-10">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[6px] border border-[#DDD5C7] bg-[#FDFCFA] px-3 py-2">
          <Search size={16} className="shrink-0 text-[#7A9188]" strokeWidth={1.75} aria-hidden />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSubmit?.();
            }}
            placeholder="Search gold coins, silver bars, rudraksh…"
            className="min-w-0 flex-1 bg-transparent font-serif text-[17px] font-semibold text-[#0A2D23] caret-[#0A2D23] placeholder:font-medium placeholder:text-[#849B90] focus:outline-none"
            autoFocus
            autoComplete="off"
            aria-label="Search query"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              className="shrink-0 text-[#849B90] transition-colors hover:text-[#0A2D23]"
              aria-label="Clear search"
            >
              <X size={15} strokeWidth={2} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onSubmit}
          className="shrink-0 rounded-[6px] bg-[#0B6B5C] px-5 py-2.5 font-sans text-[15px] font-semibold text-white transition-colors hover:bg-[#095548]"
        >
          Search
        </button>
      </div>

      <div className="mt-3.5 flex flex-col gap-4 border-t border-[#EFEAE2] pt-3 lg:flex-row lg:gap-0">
        <SearchColumn title="Suggested searches">
          <ul className="space-y-2 text-[15px] font-medium text-[#222222]">
            {suggestionList.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => onQueryChange(item)}
                  className="text-left font-medium transition-colors hover:text-[#387C71] hover:underline"
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </SearchColumn>

        <SearchColumn title="Matching categories" bordered className="lg:w-[22%]">
          <ul className="space-y-2 text-[15px] font-medium text-[#222222]">
            {categoryList.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onClose}
                  className="font-medium transition-colors hover:text-[#387C71] hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </SearchColumn>

        <SearchColumn title="Product preview" bordered className="lg:min-w-0 lg:flex-1 lg:w-auto">
          <div className="grid gap-3 sm:grid-cols-2">
            {PREVIEW_PRODUCTS.map((product) => {
              const saved = isWishlisted(product.id);
              const isAdded = isInBag(product.id);

              return (
                <article
                  key={product.id}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-[8px] border border-[#E7DFD3] bg-[#FAF8F5] shadow-[0_2px_8px_rgba(0,0,0,0.03)] transition-shadow hover:shadow-[0_8px_20px_rgba(0,0,0,0.06)]"
                >
                  <div className="relative aspect-[5/4] w-full overflow-hidden bg-[#EAE2D5]">
                    <Image
                      src={product.image}
                      alt={product.alt}
                      fill
                      className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      sizes="180px"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        toggleWishlistItem({
                          id: product.id,
                          title: product.title,
                          subtitle: product.subtitle,
                          href: product.href,
                          image: product.image,
                          alt: product.alt,
                          price: product.price,
                        })
                      }
                      aria-pressed={saved}
                      aria-label={`${saved ? "Remove from" : "Add to"} wishlist: ${product.title}`}
                      className="absolute right-2 top-2 z-10 rounded-full bg-white/90 p-1.5 shadow-sm transition-colors hover:bg-white"
                    >
                      <Heart
                        size={14}
                        className={
                          saved
                            ? "fill-[#D94F4F] text-[#D94F4F]"
                            : "text-[#2B4036]/80"
                        }
                        strokeWidth={1.75}
                      />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5">
                    <h3 className="font-serif text-[15px] font-bold leading-snug text-[#0A2D23]">
                      {product.title}
                    </h3>
                    <p className="mt-0.5 font-sans text-[12px] font-medium text-[#4F675D]">
                      {product.subtitle}
                    </p>
                    <p className="mt-1.5 font-serif text-[18px] font-bold tracking-tight text-[#0A2D23]">
                      {product.price}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddToBag(product)}
                        aria-disabled={isAdded}
                        className={`rounded-[6px] px-3 py-1.5 font-sans text-[12.5px] font-semibold text-white transition-colors ${
                          isAdded
                            ? "bg-[#1E5D48]"
                            : "bg-[#064E3B] hover:bg-[#033629]"
                        }`}
                      >
                        {isAdded ? "Added" : "Add to bag"}
                      </button>
                      <Link
                        href={product.href}
                        onClick={onClose}
                        className="font-sans text-[12.5px] font-semibold transition-colors hover:underline"
                        style={{ color: TEAL }}
                      >
                        View details
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </SearchColumn>
      </div>

      <div className="mt-3 border-t border-[#EFEAE2] pt-2.5 text-center">
        <Link
          href={displayQuery ? `${SEARCH_PATH}?q=${encodeURIComponent(displayQuery)}` : SEARCH_PATH}
          onClick={onClose}
          className="inline-flex items-center gap-1 font-sans text-[14px] font-semibold transition-opacity hover:opacity-85"
          style={{ color: TEAL }}
        >
          {displayQuery ? `View all results for ${displayQuery}` : "View all results"}
          <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}

function SearchColumn({
  title,
  children,
  bordered,
  className = "",
}: {
  title: string;
  children: ReactNode;
  bordered?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`lg:w-[20%] lg:pr-3 ${bordered ? "lg:border-l lg:border-[#EFEAE2] lg:pl-4" : ""} ${className}`}
    >
      <h4 className="font-serif text-[13.5px] font-bold uppercase tracking-[0.06em] text-[#387C71]">{title}</h4>
      <div className="mt-1.5 mb-2.5 h-px w-[min(100%,6rem)] bg-[#E8DFD0]" />
      {children}
    </div>
  );
}
