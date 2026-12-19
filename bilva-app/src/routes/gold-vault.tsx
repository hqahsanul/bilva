"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaVaultPage } from "@/components/bilva/account/bilva-vault-page";
import { RequireCustomer } from "@/components/bilva/account/require-customer";

export default function GoldVaultRoute() {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <RequireCustomer>
        <BilvaVaultPage />
      </RequireCustomer>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
