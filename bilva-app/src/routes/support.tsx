"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaSupportPage } from "@/components/bilva/account/bilva-support-page";
import { RequireCustomer } from "@/components/bilva/account/require-customer";

export default function SupportRoute() {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <RequireCustomer>
        <BilvaSupportPage />
      </RequireCustomer>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
