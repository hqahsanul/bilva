import { InvoicesPage } from "@/components/dashboard/invoices-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function InvoicesRoute() {
  return (
    <DashboardShell>
      <InvoicesPage />
    </DashboardShell>
  );
}
