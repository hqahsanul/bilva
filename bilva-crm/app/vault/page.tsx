import { VaultDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function VaultRoute() {
  return (
    <DashboardShell>
      <VaultDeskPage />
    </DashboardShell>
  );
}
