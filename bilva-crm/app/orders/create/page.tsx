import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { CreateOrderPage } from "@/components/dashboard/create-order-page";

export default function CreateOrderRoute() {
  return (
    <DashboardShell>
      <CreateOrderPage />
    </DashboardShell>
  );
}
