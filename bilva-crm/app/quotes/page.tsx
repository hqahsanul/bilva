import { QuotesDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function QuotesRoute() {
  return (
    <DashboardShell>
      <QuotesDeskPage />
    </DashboardShell>
  );
}
