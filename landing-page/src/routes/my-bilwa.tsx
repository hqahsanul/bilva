"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaLatestOrderPage } from "@/components/bilva/account/bilva-latest-order-page";
import { RequireCustomer } from "@/components/bilva/account/require-customer";

export default function MyBilwaRoute() {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <RequireCustomer>
        <BilvaLatestOrderPage />
      </RequireCustomer>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
