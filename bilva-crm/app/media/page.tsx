import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { MediaLibraryPage } from "@/components/dashboard/media-library-page";

export default function MediaRoute() {
  return (
    <DashboardShell>
      <MediaLibraryPage />
    </DashboardShell>
  );
}
