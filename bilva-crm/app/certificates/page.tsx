import { CertificatesPage } from "@/components/dashboard/certificates-page";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function CertificatesRoute() {
  return (
    <DashboardShell>
      <CertificatesPage />
    </DashboardShell>
  );
}
