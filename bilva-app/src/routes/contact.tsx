"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaContactPage } from "@/components/bilva/contact/bilva-contact-page";
import type { BilvaRichShellPageProps } from "@/lib/bilva-landing-page-props";

export default function ContactRoute({ nav, footer, rich }: BilvaRichShellPageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaContactPage rich={rich ?? undefined} />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
