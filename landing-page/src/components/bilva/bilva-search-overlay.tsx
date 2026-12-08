"use client";

import Image from "next/image";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { useMemo, type ReactNode } from "react";

import { SEARCH_PATH } from "@/lib/bilva-collection-routes";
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

  return (
    <div
      className="relative w-full rounded-[6px] border border-[#E2DDD5] bg-white px-5 pb-4 pt-4 shadow-[0_16px_36px_rgba(0,0,0,0.08)] sm:px-6 sm:pb-4 sm:pt-5 animate-in fade-in slide-in-from-top-1 duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Search Bilva"
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full text-[#6B7C75] transition-colors hover:bg-[#F5F2EC] hover:text-[#0A2D23]"
        aria-label="Close search"
      >
        <X size={18} strokeWidth={1.75} />
      </button>

      <div className="flex flex-col gap-2.5 pr-10 sm:flex-row sm:items-center sm:gap-3 sm:pr-12">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[6px] border border-[#DDD5C7] bg-[#FDFCFA] px-3.5 py-2.5">
          <Search size={18} className="shrink-0 text-[#7A9188]" strokeWidth={1.75} aria-hidden />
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
            className="min-w-0 flex-1 bg-transparent font-sans text-[17px] font-medium tracking-[0.02em] text-[#0A2D23] caret-[#0A2D23] placeholder:font-medium placeholder:text-[#849B90] focus:outline-none xl:text-[18px]"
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
              <X size={16} strokeWidth={2} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onSubmit}
          className="shrink-0 rounded-[6px] bg-[#0B6B5C] px-6 py-2.5 font-sans text-[17px] font-semibold tracking-[0.02em] text-white transition-colors hover:bg-[#095548] xl:text-[18px]"
        >
          Search
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-5 border-t border-[#EFEAE2] pt-4 lg:flex-row lg:gap-0">
        <SearchColumn title="Suggested searches">
          <ul className="space-y-2.5 font-sans text-[17px] font-medium tracking-[0.02em] text-[#283832] xl:text-[18px]">
            {suggestionList.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => onQueryChange(item)}
                  className="text-left transition-colors hover:text-[#0A2D23] hover:underline"
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </SearchColumn>

        <SearchColumn title="Matching categories" bordered className="lg:w-[26%]">
          <ul className="space-y-2.5 font-sans text-[17px] font-medium tracking-[0.02em] text-[#283832] xl:text-[18px]">
            {categoryList.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onClose}
                  className="transition-colors hover:text-[#0A2D23] hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </SearchColumn>

        <SearchColumn title="Product preview" bordered className="lg:min-w-0 lg:flex-1">
          <div className="grid gap-4 sm:grid-cols-2">
            {PREVIEW_PRODUCTS.map((product) => (
              <div key={product.id} className="flex min-w-0 items-center gap-3">
                <div className="relative h-[64px] w-[64px] shrink-0 overflow-hidden rounded-[5px] border border-[#E8E1D5] bg-[#F7F3EB]">
                  <Image
                    src={product.image}
                    alt={product.alt}
                    fill
                    className="object-cover"
                    sizes="64px"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-sans text-[17px] font-medium tracking-[0.02em] text-[#283832] xl:text-[18px]">
                    {product.label}
                  </p>
                  <Link
                    href={product.href}
                    onClick={onClose}
                    className="mt-1 inline-flex items-center gap-1 font-sans text-[15px] font-semibold tracking-[0.02em] transition-colors hover:underline xl:text-[16px]"
                    style={{ color: TEAL }}
                  >
                    View product details
                    <span aria-hidden>→</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </SearchColumn>
      </div>

      <div className="mt-4 border-t border-[#EFEAE2] pt-3 text-center">
        <Link
          href={displayQuery ? `${SEARCH_PATH}?q=${encodeURIComponent(displayQuery)}` : SEARCH_PATH}
          onClick={onClose}
          className="inline-flex items-center gap-1 font-sans text-[17px] font-semibold tracking-[0.02em] transition-opacity hover:opacity-85 xl:text-[18px]"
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
      className={`lg:w-[22%] lg:pr-4 ${bordered ? "lg:border-l lg:border-[#EFEAE2] lg:pl-5" : ""} ${className}`}
    >
      <h4 className="font-serif text-[14px] font-bold uppercase tracking-[0.06em] text-[#387C71]">
        {title}
      </h4>
      <div className="mt-1.5 mb-3 h-px w-[min(100%,6rem)] bg-[#E8DFD0]" />
      {children}
    </div>
  );
}
