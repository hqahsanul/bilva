"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaPoliciesPage } from "@/components/bilva/policies/bilva-policies-page";
import type { BilvaRichShellPageProps } from "@/lib/bilva-landing-page-props";

export default function PoliciesRoute({ nav, footer, rich }: BilvaRichShellPageProps) {
  return (
    <main className="bilva-page">
      <BilvaNavbar data={nav ?? undefined} />
      <BilvaPoliciesPage rich={rich ?? undefined} />
      <BilvaFooter showPreFooterCta={false} data={footer ?? undefined} />
    </main>
  );
}
