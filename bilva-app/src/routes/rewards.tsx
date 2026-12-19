"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaRewardsPage } from "@/components/bilva/account/bilva-rewards-page";
import { RequireCustomer } from "@/components/bilva/account/require-customer";

export default function RewardsRoute() {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <RequireCustomer>
        <BilvaRewardsPage />
      </RequireCustomer>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
