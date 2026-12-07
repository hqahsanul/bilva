"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaMyAccountPage } from "@/components/bilva/account/bilva-my-account-page";
import { RequireCustomer } from "@/components/bilva/account/require-customer";

export default function MyAccountRoute() {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <RequireCustomer>
        <BilvaMyAccountPage />
      </RequireCustomer>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
