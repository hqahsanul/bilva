import { MetalRatesPage } from "@/components/dashboard/metal-rates-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function MetalRatesRoute() {
  return (
    <DashboardShell>
      <MetalRatesPage />
    </DashboardShell>
  );
}
