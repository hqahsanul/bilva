import { OffersPage } from "@/components/dashboard/offers-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function OffersRoute() {
  return (
    <DashboardShell>
      <OffersPage />
    </DashboardShell>
  );
}
