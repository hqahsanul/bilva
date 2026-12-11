"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaMakeItPersonalPage } from "@/components/bilva/gifting/bilva-make-it-personal-page";
import type { BilvaRichShellPageProps } from "@/lib/bilva-landing-page-props";

export default function MakeItPersonalRoute({ nav, footer, rich }: BilvaRichShellPageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaMakeItPersonalPage rich={rich ?? undefined} />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
