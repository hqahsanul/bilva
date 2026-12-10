"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaCorporateListPage } from "@/components/bilva/corporate/bilva-corporate-list-page";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function CorporateGiftingPage({
  chrome,
  shelf,
  catalog,
  nav,
  footer,
}: BilvaCatalogPageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaCorporateListPage chrome={chrome} shelf={shelf} catalog={catalog} />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}