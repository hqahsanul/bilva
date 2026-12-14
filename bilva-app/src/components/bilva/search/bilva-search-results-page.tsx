"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useBilvaGlobalCms } from "@/lib/bilva-nav-context";
import { useBilvaWishlist } from "@/lib/bilva-wishlist-store";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Coins,
  FileText,
  Gift,
  Heart,
  Landmark,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import { SEARCH_RESULTS_DATA } from "@/data/bilva/search-results";
import styles from "./bilva-search-results-page.module.css";
import type { ListPageChromePayload } from "@/lib/bilva-landing-chrome-server";
import type { CatalogProductCard } from "@/lib/bilva-landing-content";
import { mergeHeroChrome } from "@/lib/bilva-list-page-chrome";

function CategoryIcon({ id }: { id: string }) {
  const className = "shrink-0 text-[#b98a3e]";
  switch (id) {
    case "gifting":
      return <Gift size={16} strokeWidth={1.7} className={className} aria-hidden="true" />;
    default:
      return <Coins size={16} strokeWidth={1.7} className={className} aria-hidden="true" />;
  }
}

function AssuranceIcon({ id }: { id: string }) {
  const className = "shrink-0 text-[#b98a3e]";
  switch (id) {
    case "heritage":
      return <Landmark size={30} strokeWidth={1.3} className={className} aria-hidden="true" />;
    case "docs":
      return <FileText size={30} strokeWidth={1.3} className={className} aria-hidden="true" />;
    default:
      return <ShieldCheck size={30} strokeWidth={1.3} className={className} aria-hidden="true" />;
  }
}

export function BilvaSearchResultsPage({
  chrome,
  catalog,
}: {
  chrome?: ListPageChromePayload | null;
  catalog?: CatalogProductCard[] | null;
} = {}) {
  const merged = mergeHeroChrome(SEARCH_RESULTS_DATA, chrome);
  const {
    heading,
    lead,
    relatedLabel,
    priceBands,
    sortOptions,
    helpCta,
    assurances,
  } = merged;

  const headingId = useId();
  const sortListId = useId();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const sortWrapRef = useRef<HTMLDivElement>(null);

  const params = useSearchParams();
  const {categories} = useBilvaGlobalCms();
  const slug = params.get("category");
  const selected = categories.find(c => c.slug === slug);
  const categoryIds = new Set(categories.filter(c => selected && (c.pub_id === selected.pub_id || c.parentId === selected.pub_id)).map(c => c.pub_id));
  const [query, setQuery] = useState(params.get("q") ?? "");
  useEffect(() => setQuery(params.get("q") ?? ""), [params]);
  const [selectedWeights, setSelectedWeights] = useState<number[]>([]);
  const [selectedBandIds, setSelectedBandIds] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<"rel" | "lo" | "hi">("rel");
  const [isSortOpen, setIsSortOpen] = useState(false);
  const wishlist = useBilvaWishlist();

  useEffect(() => {
    if (!isSortOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        sortWrapRef.current &&
        !sortWrapRef.current.contains(e.target as Node)
      ) {
        setIsSortOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isSortOpen]);

  const activeQuery = query.trim();
  const products = (catalog ?? []).filter(card => !slug || categoryIds.has(
    card.categoryId ?? categories.find(c => c.name === card.category)?.pub_id ?? ""
  )).map(card => ({
        keywords: [card.sku, card.title, card.subtitle, card.metal, card.category, card.productType, card.purity, card.collectionName, ...(card.tags ?? [])].join(" ").toLowerCase(),
        subtitle: card.subtitle,
        formattedPrice: card.price,
        id: card.sku,
        grams: card.weightG ?? 0,
        price: card.numericPrice,
        title: card.title,
        purity: card.purity || card.subtitle,
        href: card.href,
        imageSrc: card.imageSrc,
        imageAlt: card.imageAlt,
      }));

  const filteredProducts = products
    .filter((item) => {
      const haystack = item.keywords;
      const tokens = activeQuery.toLowerCase().split(/\s+/).filter(Boolean);
      return tokens.every((token) => haystack.includes(token));
    })
    .filter((item) => {
      const weightMatch =
        selectedWeights.length === 0 || selectedWeights.includes(item.grams);
      const bandMatch =
        selectedBandIds.length === 0 ||
        selectedBandIds.some((bandId) => {
          const band = priceBands.find((b) => b.id === bandId);
          return band ? item.price >= band.min && item.price < band.max : false;
        });
      return weightMatch && bandMatch;
    })
    .sort((a, b) => {
      if (sortBy === "lo") return a.price - b.price;
      if (sortBy === "hi") return b.price - a.price;
      return 0;
    });

  const activeSortLabel =
    sortOptions.find((opt) => opt.value === sortBy)?.label ?? "Relevance";

  const toggleWeight = (grams: number) => {
    setSelectedWeights((prev) =>
      prev.includes(grams) ? prev.filter((g) => g !== grams) : [...prev, grams]
    );
  };

  const toggleBand = (bandId: string) => {
    setSelectedBandIds((prev) =>
      prev.includes(bandId)
        ? prev.filter((id) => id !== bandId)
        : [...prev, bandId]
    );
  };

  const clearAllFilters = () => {
    setSelectedWeights([]);
    setSelectedBandIds([]);
  };

  return (
    <section className={styles["page"]} aria-labelledby={headingId}>
      <div className={BILVA_SITE_SHELL_CLASS}>
        {/* Hero search banner */}
        <section className={styles["hero"]} aria-label="Search">
          <h1 id={headingId} className={styles["heading"]}>
            {selected?.name ?? heading}
          </h1>
          <p className={styles["lead"]}>{lead}</p>

          <search>
            <form
              className={styles["searchBar"]}
              onSubmit={(e) => e.preventDefault()}
            >
              <Search size={19} strokeWidth={1.7} aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search products"
                className={styles["searchInput"]}
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className={styles["clearBtn"]}
                >
                  <X size={17} strokeWidth={1.8} aria-hidden="true" />
                </button>
              ) : null}
              <button type="submit" className={styles["goBtn"]}>
                Search
              </button>
            </form>
          </search>

          <div className={styles["infoRow"]}>
            <span>
              Showing{" "}
              <strong>
                {filteredProducts.length}{" "}
                {filteredProducts.length === 1 ? "result" : "results"}
              </strong>{" "}
              {activeQuery && <>for <strong>{activeQuery}</strong></>}
            </span>
          </div>

          <div className={styles["catsRow"]}>
            <span className={styles["catsLabel"]}>{relatedLabel}</span>
            <Link href="/search" className={styles["catPill"]}>All products</Link>
            {categories.map((cat) => (
              <Link key={cat.slug} href={cat.href} className={styles["catPill"]}>
                <CategoryIcon id={cat.slug} />
                <span>{cat.label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Sidebar filters + Results */}
        <div className={styles["layout"]}>
          <aside className={styles["filters"]} aria-label="Filters">
            <div className={styles["filterHead"]}>
              <h2 className={styles["filterTitle"]}>Filters</h2>
              <button
                type="button"
                onClick={clearAllFilters}
                className={styles["linkBtn"]}
              >
                Clear all
              </button>
            </div>

            <details className={styles["filterGroup"]} open>
              <summary className={styles["filterSummary"]}>
                <span>Weight</span>
              </summary>
              <div className={styles["filterOpts"]}>
                {[...new Set(products.map(p => p.grams).filter(Boolean))].sort((a,b) => a-b).map(g => (
                  <label key={g} className={styles["cbLabel"]}>
                    <input type="checkbox" checked={selectedWeights.includes(g)} onChange={() => toggleWeight(g)} className={styles["checkbox"]} />
                    <span>{g} g ({products.filter(p => p.grams === g).length})</span>
                  </label>
                ))}
              </div>
            </details>
            <details className={styles["filterGroup"]} open>
              <summary className={styles["filterSummary"]}>
                <span>Price</span>
                <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
              </summary>
              <div className={styles["filterOpts"]}>
                {priceBands.map((band) => {
                  const count = products.filter(
                    (p) => p.price >= band.min && p.price < band.max
                  ).length;
                  return (
                    <label key={band.id} className={styles["cbLabel"]}>
                      <input
                        type="checkbox"
                        checked={selectedBandIds.includes(band.id)}
                        onChange={() => toggleBand(band.id)}
                        className={styles["checkbox"]}
                      />
                      <span>
                        {band.label} ({count})
                      </span>
                    </label>
                  );
                })}
              </div>
            </details>
          </aside>

          <section aria-label="Results">
            <div className={styles["resHeader"]}>
              <h2 className={styles["resTitle"]}>
                {filteredProducts.length}{" "}
                {filteredProducts.length === 1 ? "result" : "results"} {activeQuery && "for " + activeQuery}
              </h2>

              <div className={styles["sortWrap"]}>
                <span>Sort by:</span>
                <div ref={sortWrapRef} className={styles["ddWrap"]}>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={isSortOpen}
                    aria-controls={sortListId}
                    onClick={() => setIsSortOpen((open) => !open)}
                    className={styles["ddBtn"]}
                  >
                    <span>{activeSortLabel}</span>
                    <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
                  </button>
                  {isSortOpen ? (
                    <ul
                      id={sortListId}
                      role="listbox"
                      aria-label="Sort results"
                      className={styles["ddList"]}
                    >
                      {sortOptions.map((option) => {
                        const selected = sortBy === option.value;
                        return (
                          <li
                            key={option.value}
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setSortBy(option.value);
                              setIsSortOpen(false);
                            }}
                            className={`${styles["ddOption"]} ${
                              selected ? styles["ddOptionSelected"] : ""
                            }`}
                          >
                            <span>{option.label}</span>
                            {selected ? (
                              <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>

            <div className={styles["grid"]}>
              {filteredProducts.length > 0 ? (
                filteredProducts.map((item) => {
                  const isSaved = wishlist.has(item.id);
                  return (
                    <article key={item.id} className={styles["card"]}>
                      <div className={styles["media"]}>
                        <Image
                          src={item.imageSrc}
                          alt={item.imageAlt}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => wishlist.toggle({id:item.id, title:item.title, subtitle:item.subtitle, image:item.imageSrc, alt:item.imageAlt, href:item.href, price:item.formattedPrice})}
                          aria-pressed={isSaved}
                          aria-label={`Save ${item.title} to wishlist`}
                          className={`${styles["heartBtn"]} ${
                            isSaved ? styles["heartActive"] : ""
                          }`}
                        >
                          <Heart
                            size={16}
                            strokeWidth={1.7}
                            className={isSaved ? "fill-current" : ""}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <div className={styles["cardBody"]}>
                        <h3 className={styles["cardTitle"]}>{item.title}</h3>
                        <div className={styles["cardMeta"]}>
                          <span>{item.subtitle}</span>
                        </div>
                        <div className={styles["cardPrice"]}>
                          <strong>{item.formattedPrice}</strong>
                        </div>
                        <Link href={item.href} className={styles["viewLink"]}>
                          View details
                        </Link>
                      </div>
                    </article>
                  );
                })
              ) : (
                <p className={styles["empty"]}>
                  {catalog ? "No products match these filters." : "Catalog temporarily unavailable."}
                </p>
              )}
            </div>

          </section>
        </div>

        {/* Help CTA banner */}
        <section className={styles["ctaBanner"]} aria-label="Help">
          <div className={styles["ctaImageWrap"]}>
            <Image
              src={helpCta.imageSrc}
              alt={helpCta.imageAlt}
              fill
              sizes="(max-width: 900px) 100vw, 240px"
              className="object-cover"
            />
          </div>
          <div className={styles["ctaCopy"]}>
            <h2 className={styles["ctaTitle"]}>{helpCta.heading}</h2>
            <p className={styles["ctaDesc"]}>{helpCta.description}</p>
          </div>
          <Link href={helpCta.ctaHref} className={styles["askBtn"]}>
            <span>{helpCta.ctaLabel}</span>
            <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </section>

        {/* Assurances strip */}
        <section className={styles["trust"]} aria-label="Assurances">
          {assurances.map((item) => (
            <div key={item.id} className={styles["trustItem"]}>
              <AssuranceIcon id={item.id} />
              <span>{item.label}</span>
            </div>
          ))}
        </section>
      </div>
    </section>
  );
}
