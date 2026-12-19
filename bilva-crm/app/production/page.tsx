import { ProductionDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function ProductionRoute() {
  return (
    <DashboardShell>
      <ProductionDeskPage />
    </DashboardShell>
  );
}
