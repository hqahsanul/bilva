import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SiteContentPage } from "@/components/dashboard/site-content-page";

export default function SiteContentRoute() {
  return (
    <DashboardShell>
      <SiteContentPage />
    </DashboardShell>
  );
}
