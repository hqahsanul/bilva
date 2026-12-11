"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaGiftingListPage } from "@/components/bilva/gifting/bilva-gifting-list-page";
import type { BilvaCatalogPageProps } from "@/lib/bilva-catalog-page-props";

export type { BilvaCatalogPageProps };

export default function GiftingPage({
  chrome,
  shelf,
  catalog,
  nav,
  footer,
}: BilvaCatalogPageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaGiftingListPage chrome={chrome} shelf={shelf} catalog={catalog} />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}