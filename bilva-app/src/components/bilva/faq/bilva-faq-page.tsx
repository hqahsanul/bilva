"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Minus, Plus } from "lucide-react";

import {
  FAQ_PAGE,
  type FaqCategoryId,
  type FaqItem,
} from "@/data/bilva/faq";
import { BILVA_SITE_SHELL_CLASS } from "@/lib/bilva-site-shell";
import type { RichPagePayload } from "@/lib/bilva-landing-chrome-server";
import { cn } from "@/lib/utils";

function faqItemsFromRich(rich?: RichPagePayload | null): FaqItem[] | null {
  const blocks = rich?.blocks?.filter((b) => b.heading?.trim() || b.body?.trim());
  if (!blocks?.length) return null;
  return blocks.map((block, index) => ({
    id: `cms-${index}`,
    category: "products" as const,
    question: block.heading?.trim() || `Question ${index + 1}`,
    answer: block.body?.trim() || "",
  }));
}

export function BilvaFaqPage({ rich }: { rich?: RichPagePayload | null } = {}) {
  const {
    breadcrumbCurrent,
    eyebrow,
    title: staticTitle,
    description: staticDescription,
    categories,
    items: staticItems,
    emptyLabel,
    contactCta,
  } = FAQ_PAGE;
  const title = rich?.title?.trim() || staticTitle;
  const description = rich?.subtitle?.trim() || staticDescription;
  const items = faqItemsFromRich(rich) ?? staticItems;

  const [activeCategory, setActiveCategory] = useState<FaqCategoryId | "all">("all");
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const visibleItems = useMemo(() => {
    if (activeCategory === "all") return items;
    return items.filter((item) => item.category === activeCategory);
  }, [activeCategory, items]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="w-full bg-[#FAF7F2] text-[#0A2D23]">
      <section className="border-b border-[#E8DFD3]" aria-labelledby="faq-heading">
        <div className={cn(BILVA_SITE_SHELL_CLASS, "pb-10 pt-6 sm:pb-12 sm:pt-8")}>
          <nav className="font-sans text-[12px] text-[#8A9590]" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-[#0B6B5C]">
              Home
            </Link>
            <span className="mx-1.5">/</span>
            <span className="font-medium text-[#0B6B5C]">{breadcrumbCurrent}</span>
          </nav>

          <div className="mt-8 flex items-center gap-3 sm:mt-10">
            <span className="font-serif text-[11px] font-bold uppercase tracking-[0.2em] text-[#B07A24]">
              {eyebrow}
            </span>
            <span className="h-px w-12 bg-[#D4B87A] sm:w-16" aria-hidden />
          </div>

          <h1
            id="faq-heading"
            className="mt-3 max-w-3xl font-serif text-[clamp(2.125rem,4.9vw,3.25rem)] font-medium leading-[1.08] tracking-[-0.01em] text-[#0A2D23]"
          >
            {title}
          </h1>
          <p className="mt-3 max-w-2xl font-sans text-[15px] leading-[1.55] text-[#4B5754] sm:text-[16px]">
            {description}
          </p>
        </div>
      </section>

      <section className={cn(BILVA_SITE_SHELL_CLASS, "py-8 sm:py-10")} aria-label="FAQ categories">
        <div className="flex flex-wrap gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={cn(
              "cursor-pointer rounded-full border px-4 py-2 font-sans text-[13px] font-medium transition-colors sm:text-[13.5px]",
              activeCategory === "all"
                ? "border-[#064E3B] bg-[#064E3B] text-white"
                : "border-[#D5CDC0] bg-white text-[#0A2D23] hover:border-[#A67C44]",
            )}
          >
            All questions
          </button>
          {categories.map((category) => {
            const isActive = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => setActiveCategory(category.id)}
                className={cn(
                  "cursor-pointer rounded-full border px-4 py-2 font-sans text-[13px] font-medium transition-colors sm:text-[13.5px]",
                  isActive
                    ? "border-[#064E3B] bg-[#064E3B] text-white"
                    : "border-[#D5CDC0] bg-white text-[#0A2D23] hover:border-[#A67C44]",
                )}
              >
                {category.label}
              </button>
            );
          })}
        </div>

        <div className="mt-7 overflow-hidden rounded-[10px] border border-[#E0D9D0] bg-[#FDFBF7] sm:mt-8">
          {visibleItems.length === 0 ? (
            <p className="px-5 py-8 font-sans text-[15px] text-[#5A7369] sm:px-6">{emptyLabel}</p>
          ) : (
            <div className="divide-y divide-[#E6DFD4]">
              {visibleItems.map((item) => {
                const isOpen = !!openIds[item.id];
                return (
                  <div key={item.id} className="px-5 sm:px-6">
                    <button
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      aria-expanded={isOpen}
                      className="group flex w-full cursor-pointer items-start justify-between gap-4 py-4 text-left sm:py-5"
                    >
                      <span className="font-sans text-[15.5px] font-medium leading-snug text-[#0A2D23] transition-colors group-hover:text-[#387C71] sm:text-[17px]">
                        {item.question}
                      </span>
                      <span className="mt-0.5 shrink-0 text-[#2C4A3E] transition-colors group-hover:text-[#387C71]">
                        {isOpen ? (
                          <Minus size={18} strokeWidth={2} aria-hidden />
                        ) : (
                          <Plus size={18} strokeWidth={2} aria-hidden />
                        )}
                      </span>
                    </button>
                    {isOpen ? (
                      <div className="animate-in fade-in pb-4 pr-8 duration-200 sm:pb-5">
                        <p className="max-w-3xl font-sans text-[14.5px] leading-relaxed text-[#4A5D55] sm:text-[15.5px]">
                          {item.answer}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section
        className={cn(BILVA_SITE_SHELL_CLASS, "pb-12 sm:pb-16")}
        aria-labelledby="faq-contact-heading"
      >
        <div className="rounded-[10px] border border-[#CCD8CC] bg-[#E8EFE6] px-5 py-7 sm:px-8 sm:py-9">
          <h2
            id="faq-contact-heading"
            className="font-serif text-[clamp(1.55rem,2.8vw,2.1rem)] font-medium leading-tight text-[#0A2D23]"
          >
            {contactCta.title}
          </h2>
          <p className="mt-2 max-w-2xl font-sans text-[14.5px] leading-relaxed text-[#3D574D] sm:text-[15.5px]">
            {contactCta.body}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <Link
              href={contactCta.primary.href}
              className="inline-flex h-11 items-center justify-center rounded-[6px] bg-[#064E3B] px-5 font-sans text-[14px] font-medium text-white transition-colors hover:bg-[#033629]"
            >
              {contactCta.primary.label}
            </Link>
            <Link
              href={contactCta.secondary.href}
              className="inline-flex h-11 items-center justify-center rounded-[6px] border border-[#0A2D23]/25 bg-transparent px-5 font-sans text-[14px] font-medium text-[#0A2D23] transition-colors hover:border-[#0A2D23] hover:bg-white/50"
            >
              {contactCta.secondary.label}
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-sans text-[13px] text-[#2F4A42]">
            <Link href={contactCta.policies.href} className="underline underline-offset-4 hover:text-[#0A2D23]">
              {contactCta.policies.label}
            </Link>
            <Link href={contactCta.refunds.href} className="underline underline-offset-4 hover:text-[#0A2D23]">
              {contactCta.refunds.label}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
