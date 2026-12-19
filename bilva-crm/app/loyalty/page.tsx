import { LoyaltyDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function LoyaltyRoute() {
  return (
    <DashboardShell>
      <LoyaltyDeskPage />
    </DashboardShell>
  );
}
