import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { OrdersPage } from "@/components/dashboard/orders-page";

export default function OrdersRoute() {
  return (
    <DashboardShell>
      <OrdersPage />
    </DashboardShell>
  );
}
