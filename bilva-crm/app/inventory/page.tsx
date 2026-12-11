import { InventoryPage } from "@/components/dashboard/inventory-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function InventoryRoute() {
  return (
    <DashboardShell>
      <InventoryPage />
    </DashboardShell>
  );
}
