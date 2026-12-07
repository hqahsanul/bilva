import { EnquiriesPage } from "@/components/dashboard/enquiries-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function EnquiriesRoute() {
  return (
    <DashboardShell>
      <EnquiriesPage />
    </DashboardShell>
  );
}
