import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProductWizardClient } from "./wizard-client";

export default function ProductWizardPage() {
  return (
    <DashboardShell>
      <Suspense fallback={<div className="py-16 text-center text-[15px] text-[#3d4642]">Loading…</div>}>
        <ProductWizardClient />
      </Suspense>
    </DashboardShell>
  );
}
