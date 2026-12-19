import { ApprovalsDeskPage } from "@/components/dashboard/static-desk";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function ApprovalsRoute() {
  return (
    <DashboardShell>
      <ApprovalsDeskPage />
    </DashboardShell>
  );
}
