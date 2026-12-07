import { SettingsPage } from "@/components/dashboard/settings-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function SettingsRoute() {
  return (
    <DashboardShell>
      <SettingsPage />
    </DashboardShell>
  );
}
