import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AddProductWizard } from "@/components/dashboard/add-product/add-product-wizard";

export default function NewProductPage() {
  return (
    <DashboardShell>
      <AddProductWizard initialStep={1} />
    </DashboardShell>
  );
}
