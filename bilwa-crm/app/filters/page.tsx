import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { FiltersPage } from "@/components/dashboard/filters-page";

export default function FiltersRoute() {
  return (
    <DashboardShell>
      <FiltersPage />
    </DashboardShell>
  );
}
