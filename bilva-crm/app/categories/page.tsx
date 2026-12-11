import { CategoriesPage } from "@/components/dashboard/categories-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function CategoriesRoute() {
  return (
    <DashboardShell>
      <CategoriesPage />
    </DashboardShell>
  );
}
