import { InsightsDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function InsightsRoute() {
  return (
    <DashboardShell>
      <InsightsDeskPage />
    </DashboardShell>
  );
}
