import { ShippingDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function ShippingRoute() {
  return (
    <DashboardShell>
      <ShippingDeskPage />
    </DashboardShell>
  );
}
