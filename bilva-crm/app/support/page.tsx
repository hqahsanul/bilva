import { SupportPage } from "@/components/dashboard/support-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function SupportRoute() {
  return (
    <DashboardShell>
      <SupportPage />
    </DashboardShell>
  );
}
