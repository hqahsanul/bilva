import { CustomersPage } from "@/components/dashboard/customers-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function CustomersRoute() {
  return (
    <DashboardShell>
      <CustomersPage />
    </DashboardShell>
  );
}
