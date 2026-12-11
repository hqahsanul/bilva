import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProductsPage } from "@/components/dashboard/products-page";

export default function ProductsRoute() {
  return (
    <DashboardShell>
      <ProductsPage />
    </DashboardShell>
  );
}
