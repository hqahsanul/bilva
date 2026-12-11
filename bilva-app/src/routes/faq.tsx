"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaFaqPage } from "@/components/bilva/faq/bilva-faq-page";
import type { BilvaRichShellPageProps } from "@/lib/bilva-landing-page-props";

export default function FaqRoute({ nav, footer, rich }: BilvaRichShellPageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaFaqPage rich={rich ?? undefined} />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
