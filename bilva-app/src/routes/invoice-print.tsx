"use client";

import { BilvaNavbar } from "@/components/bilva/bilva-navbar";
import { BilvaFooter } from "@/components/bilva/bilva-footer";
import { BilvaInvoicePrint } from "@/components/bilva/account/bilva-invoice-print";
import { RequireCustomer } from "@/components/bilva/account/require-customer";

export default function InvoicePrintRoute({ orderId }: { orderId: string }) {
  return (
    <main className="bilva-page">
      <BilvaNavbar />
      <RequireCustomer>
        <BilvaInvoicePrint orderId={orderId} />
      </RequireCustomer>
      <BilvaFooter showPreFooterCta={false} />
    </main>
  );
}
