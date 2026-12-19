import { CampaignsDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function CampaignsRoute() {
  return (
    <DashboardShell>
      <CampaignsDeskPage />
    </DashboardShell>
  );
}
