"use client";

import { Suspense } from "react";
import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaOrderConfirmedPage } from "@/components/bilva/checkout/bilva-order-confirmed-page";

export default function CheckoutConfirmedRoute() {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <Suspense fallback={null}>
        <BilvaOrderConfirmedPage />
      </Suspense>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
